import logging
from datetime import datetime, timezone
from decimal import Decimal
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from database.db import db
from app.models.user import User
from app.models.food_listing import FoodListing
from app.models.donation_request import DonationRequest
from app.utils.auth import (
    role_required,
    verified_required,
    _get_current_authenticated_user,
)
from app.schemas.ngo_donation_request_schemas import (
    NgoDonationRequestCreateSchema,
    NgoDonationRequestQuerySchema,
)

logger = logging.getLogger(__name__)

ngo_donation_requests_bp = Blueprint("ngo_donation_requests", __name__)
create_schema = NgoDonationRequestCreateSchema()
query_schema = NgoDonationRequestQuerySchema()


def _serialize_donation_request(req):
    """
    Serializes a donation request for NGO recipient view.
    Includes request metadata, food listing context, and donor organization info.
    Strictly suppresses private donor information (exact street pickup address,
    donor phone numbers, password hashes, and user credentials).
    """
    listing = req.food_listing
    donor_profile = None
    if listing and listing.donor:
        donor_profile = listing.donor.donor_profile

    return {
        "id": req.id,
        "food_listing_id": req.food_listing_id,
        "ngo_id": req.ngo_id,
        "requested_quantity": float(req.requested_quantity) if req.requested_quantity is not None else 0.0,
        "request_notes": req.request_notes,
        "status": req.status,
        "created_at": req.created_at.isoformat() if req.created_at else None,
        "updated_at": req.updated_at.isoformat() if req.updated_at else None,
        "listing_title": listing.title if listing else None,
        "listing_category": listing.category if listing else None,
        "listing_unit": listing.unit if listing else None,
        "listing_status": listing.status if listing else None,
        "listing_available_quantity": float(listing.available_quantity) if listing and listing.available_quantity is not None else 0.0,
        "listing_total_quantity": float(listing.total_quantity) if listing and listing.total_quantity is not None else 0.0,
        "listing_expiry_time": listing.expiry_time.isoformat() if listing and listing.expiry_time else None,
        "listing_pickup_deadline": listing.pickup_deadline.isoformat() if listing and listing.pickup_deadline else None,
        "donor_organization_name": donor_profile.organization_name if donor_profile else None,
        "donor_organization_type": donor_profile.org_type if donor_profile else None,
        "donor_city": donor_profile.city if donor_profile else None,
        "food_listing": {
            "id": listing.id,
            "title": listing.title,
            "category": listing.category,
            "unit": listing.unit,
            "status": listing.status,
            "total_quantity": float(listing.total_quantity) if listing.total_quantity is not None else 0.0,
            "available_quantity": float(listing.available_quantity) if listing.available_quantity is not None else 0.0,
            "prepared_at": listing.prepared_at.isoformat() if listing.prepared_at else None,
            "expiry_time": listing.expiry_time.isoformat() if listing.expiry_time else None,
            "pickup_deadline": listing.pickup_deadline.isoformat() if listing.pickup_deadline else None,
            "storage_handling_instructions": listing.storage_handling_instructions,
            "donor_organization_name": donor_profile.organization_name if donor_profile else None,
            "donor_organization_type": donor_profile.org_type if donor_profile else None,
            "donor_city": donor_profile.city if donor_profile else None,
        } if listing else None,
    }


@ngo_donation_requests_bp.route("", methods=["POST"])
@role_required("ngo")
@verified_required
def create_donation_request():
    """
    POST /api/ngo/donation-requests
    Allows a verified NGO to request food from an active, available listing.

    Business Rules:
      - NGO identity is derived exclusively from the authenticated JWT user.
      - Listing must exist and have status 'available' or 'partially_claimed'.
      - Listing available_quantity must be > 0.
      - Listing pickup_deadline and expiry_time must be strictly in the future.
      - requested_quantity must be > 0 and <= listing.available_quantity.
      - Initial request status is 'pending'.
      - Does NOT decrement listing available_quantity or change listing status (deferred to donor approval).
      - Rejects duplicate active requests ('pending' or 'approved') from the same NGO for the same listing.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({
            "status": "error",
            "message": "Request body must be valid JSON."
        }), 400

    try:
        data = create_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    food_listing_id = data["food_listing_id"]
    requested_qty = Decimal(str(data["requested_quantity"]))
    request_notes = data.get("request_notes")
    if request_notes:
        request_notes = request_notes.strip()

    # 1. Fetch food listing
    listing = db.session.get(FoodListing, food_listing_id)
    if not listing:
        return jsonify({
            "status": "error",
            "message": "Food listing not found."
        }), 404

    # 2. Check listing status
    if listing.status not in ("available", "partially_claimed"):
        return jsonify({
            "status": "error",
            "message": f"Food listing is not available for requests (current status: '{listing.status}')."
        }), 400

    # 3. Check listing quantity
    if listing.available_quantity <= 0:
        return jsonify({
            "status": "error",
            "message": "Food listing has no available quantity remaining."
        }), 400

    # 4. Check deadlines
    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    if listing.pickup_deadline <= now_utc:
        return jsonify({
            "status": "error",
            "message": "Food listing pickup deadline has already passed."
        }), 400

    if listing.expiry_time <= now_utc:
        return jsonify({
            "status": "error",
            "message": "Food listing has already expired."
        }), 400

    # 5. Check requested quantity bounds
    available_qty = Decimal(str(listing.available_quantity))
    if requested_qty <= Decimal("0"):
        return jsonify({
            "status": "error",
            "message": "Requested quantity must be greater than zero."
        }), 400

    if requested_qty > available_qty:
        return jsonify({
            "status": "error",
            "message": f"Requested quantity ({requested_qty}) exceeds available quantity ({listing.available_quantity} {listing.unit})."
        }), 400

    # 6. Concurrency Serialization & Duplicate Check
    # Commit the read transaction from prior user authentication and listing lookup
    # to establish a fresh transaction starting with a pessimistic row lock.
    try:
        db.session.commit()

        # Acquire a pessimistic row lock on the authenticated NGO's user row in MySQL InnoDB.
        # This serializes request creation for the same NGO, preventing race conditions
        # between simultaneous duplicate requests, while allowing different NGOs to request concurrently.
        # with_for_update() executes SELECT ... FOR UPDATE on users table,
        # ensuring the row lock is acquired in MySQL InnoDB even if the User entity
        # is already present in SQLAlchemy's identity map.
        locked_user = db.session.scalar(
            db.select(User).where(User.id == user.id).with_for_update()
        )

        # Fix 1: User existence check
        if not locked_user:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "User account no longer exists."
            }), 401

        # Fix 2: Live authorization revalidation inside the locked transaction
        if locked_user.role != "ngo" or locked_user.status != "verified":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Access forbidden: Account is not authorized for verified NGO operations."
            }), 403

        # Check for duplicate active request ('pending' or 'approved') from this NGO for this listing.
        # We perform a narrowly scoped locking/current read filtered by ngo_id, food_listing_id,
        # and active statuses using with_for_update().
        # This guarantees:
        # 1. Bypasses MySQL REPEATABLE READ snapshot isolation to read the latest committed rows,
        #    ensuring requests committed while waiting on the User lock are immediately visible.
        # 2. Rejects duplicate active requests ('pending' or 'approved') with HTTP 409 while
        #    permitting new requests if previous requests were 'cancelled' or 'rejected'.
        existing_active = db.session.scalar(
            db.select(DonationRequest)
            .where(
                DonationRequest.ngo_id == user.id,
                DonationRequest.food_listing_id == food_listing_id,
                DonationRequest.status.in_(["pending", "approved"])
            )
            .with_for_update()
        )
        if existing_active:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"You already have an active donation request for this food listing with status '{existing_active.status}'."
            }), 409

        # 7. Create pending request
        new_request = DonationRequest(
            food_listing_id=food_listing_id,
            ngo_id=locked_user.id,
            requested_quantity=requested_qty,
            request_notes=request_notes if request_notes else None,
            status="pending"
        )
        # Invariant: Do NOT decrement listing available_quantity
        # Invariant: Do NOT change listing status
        db.session.add(new_request)
        db.session.commit()

        logger.info(
            "NGO %d created donation request %d for listing %d (quantity: %s %s)",
            locked_user.id, new_request.id, listing.id, str(requested_qty), listing.unit
        )

        return jsonify({
            "status": "success",
            "message": "Donation request submitted successfully.",
            "donation_request": _serialize_donation_request(new_request)
        }), 201

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to create donation request: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to create donation request due to an internal server error. Please try again later."
        }), 500


@ngo_donation_requests_bp.route("", methods=["GET"])
@role_required("ngo")
@verified_required
def list_my_donation_requests():
    """
    GET /api/ngo/donation-requests
    Lists donation requests submitted exclusively by the authenticated NGO.
    Supports pagination (page, per_page) and optional status filtering.
    Orders newest requests first.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        params = query_schema.load(request.args)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Invalid query parameters.",
            "errors": err.messages
        }), 400

    page = params["page"]
    per_page = params["per_page"]
    status_filter = params.get("status")

    # Base query restricted strictly to authenticated NGO
    stmt = db.select(DonationRequest).where(DonationRequest.ngo_id == user.id)

    if status_filter:
        stmt = stmt.where(DonationRequest.status == status_filter)

    # Count total matching items
    count_stmt = db.select(db.func.count()).select_from(stmt.subquery())
    total_items = db.session.scalar(count_stmt) or 0

    # Sort newest first
    stmt = stmt.order_by(DonationRequest.created_at.desc(), DonationRequest.id.desc())
    stmt = stmt.offset((page - 1) * per_page).limit(per_page)

    requests = db.session.scalars(stmt).all()
    total_pages = (total_items + per_page - 1) // per_page if total_items > 0 else 1

    return jsonify({
        "status": "success",
        "donation_requests": [_serialize_donation_request(r) for r in requests],
        "pagination": {
            "page": page,
            "per_page": per_page,
            "total_items": total_items,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_prev": page > 1,
        }
    }), 200


@ngo_donation_requests_bp.route("/<int:request_id>", methods=["GET"])
@role_required("ngo")
@verified_required
def get_donation_request_details(request_id):
    """
    GET /api/ngo/donation-requests/<request_id>
    Retrieves the details of a specific donation request belonging to the authenticated NGO.
    Returns 404 if the request does not exist or belongs to another NGO.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    req = db.session.get(DonationRequest, request_id)
    if not req or req.ngo_id != user.id:
        return jsonify({
            "status": "error",
            "message": "Donation request not found."
        }), 404

    return jsonify({
        "status": "success",
        "donation_request": _serialize_donation_request(req)
    }), 200


@ngo_donation_requests_bp.route("/<int:request_id>/cancel", methods=["PATCH"])
@role_required("ngo")
@verified_required
def cancel_donation_request(request_id):
    """
    PATCH /api/ngo/donation-requests/<request_id>/cancel
    Allows an NGO to cancel only its own pending donation request.

    Business Rules:
      - Only requests with status 'pending' can be cancelled.
      - Rejects cancellation of 'approved', 'rejected', 'completed', or 'cancelled' requests with HTTP 400.
      - Returns 404 if the request does not exist or belongs to another NGO.
      - Stock available_quantity is NOT modified (pending requests never decremented stock).
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    req = db.session.get(DonationRequest, request_id)
    if not req or req.ngo_id != user.id:
        return jsonify({
            "status": "error",
            "message": "Donation request not found."
        }), 404

    if req.status != "pending":
        return jsonify({
            "status": "error",
            "message": f"Only pending requests can be cancelled. Current request status is '{req.status}'."
        }), 400

    try:
        req.status = "cancelled"
        # Invariant: No change to listing.available_quantity or listing.status
        db.session.commit()

        logger.info("NGO %d cancelled donation request %d", user.id, req.id)

        return jsonify({
            "status": "success",
            "message": "Donation request cancelled successfully.",
            "donation_request": _serialize_donation_request(req)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to cancel donation request %d: %s", request_id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to cancel donation request due to an internal server error. Please try again later."
        }), 500
