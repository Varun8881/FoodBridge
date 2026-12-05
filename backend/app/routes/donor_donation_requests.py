import logging
import secrets
from datetime import datetime, timezone, timedelta
from werkzeug.security import generate_password_hash
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from database.db import db
from app.models.user import User
from app.models.food_listing import FoodListing
from app.models.donation_request import DonationRequest
from app.models.pickup_record import PickupRecord
from app.models.notification import Notification
from app.utils.auth import (
    role_required,
    verified_required,
    _get_current_authenticated_user,
)
from app.schemas.donor_donation_request_schemas import DonorDonationRequestQuerySchema

logger = logging.getLogger(__name__)

donor_donation_requests_bp = Blueprint("donor_donation_requests", __name__)
query_schema = DonorDonationRequestQuerySchema()


def _serialize_donation_request(req):
    """
    Serializes a donation request for a donor's view.
    Includes request metadata, food listing context, and NGO organization info.
    Strictly suppresses private NGO information (password hashes, credentials).
    """
    listing = req.food_listing
    ngo = req.ngo
    ngo_profile = ngo.ngo_profile if ngo else None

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
        "ngo_organization_name": ngo_profile.ngo_name if ngo_profile else None,
        "ngo_name": ngo_profile.ngo_name if ngo_profile else None,
        "ngo_organization_type": None,
        "ngo_city": ngo_profile.city if ngo_profile else None,
        "ngo_phone": ngo_profile.phone if ngo_profile else None,
        "ngo_contact_person": ngo_profile.contact_person if ngo_profile else None,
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
        } if listing else None,
    }


@donor_donation_requests_bp.route("", methods=["GET"])
@role_required("donor")
@verified_required
def list_donation_requests_on_my_listings():
    """
    GET /api/donor/donation-requests
    Lists all donation requests made on the authenticated donor's food listings.
    Supports optional filtering by status and food_listing_id, plus pagination.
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
    listing_id_filter = params.get("food_listing_id")

    # Base query: join DonationRequest -> FoodListing restricted to donor's own listings
    stmt = (
        db.select(DonationRequest)
        .join(FoodListing, DonationRequest.food_listing_id == FoodListing.id)
        .where(FoodListing.donor_id == user.id)
    )

    if status_filter:
        stmt = stmt.where(DonationRequest.status == status_filter)

    if listing_id_filter:
        stmt = stmt.where(DonationRequest.food_listing_id == listing_id_filter)

    # Count total matching items
    count_stmt = db.select(db.func.count()).select_from(stmt.subquery())
    total_items = db.session.scalar(count_stmt) or 0

    # Sort newest first, paginate
    stmt = stmt.order_by(DonationRequest.created_at.desc(), DonationRequest.id.desc())
    stmt = stmt.offset((page - 1) * per_page).limit(per_page)

    requests_list = db.session.scalars(stmt).all()
    total_pages = (total_items + per_page - 1) // per_page if total_items > 0 else 1

    return jsonify({
        "status": "success",
        "donation_requests": [_serialize_donation_request(r) for r in requests_list],
        "pagination": {
            "page": page,
            "per_page": per_page,
            "total_items": total_items,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_prev": page > 1,
        }
    }), 200


@donor_donation_requests_bp.route("/<int:request_id>", methods=["GET"])
@role_required("donor")
@verified_required
def get_donation_request_details(request_id):
    """
    GET /api/donor/donation-requests/<request_id>
    Retrieves details of a specific donation request on one of the authenticated donor's listings.
    Returns 404 if the request does not exist or belongs to a listing owned by another donor.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    req = db.session.get(DonationRequest, request_id)
    if not req:
        return jsonify({
            "status": "error",
            "message": "Donation request not found."
        }), 404

    # Ownership check: the food listing must belong to the authenticated donor
    listing = db.session.get(FoodListing, req.food_listing_id)
    if not listing or listing.donor_id != user.id:
        return jsonify({
            "status": "error",
            "message": "Donation request not found."
        }), 404

    return jsonify({
        "status": "success",
        "donation_request": _serialize_donation_request(req)
    }), 200


@donor_donation_requests_bp.route("/<int:request_id>/approve", methods=["PATCH"])
@role_required("donor")
@verified_required
def approve_donation_request(request_id):
    """
    PATCH /api/donor/donation-requests/<request_id>/approve
    Allows a verified donor to approve a pending donation request on one of their listings.

    Business Rules:
      - Only requests with status 'pending' can be approved.
      - The food listing must belong to the authenticated donor.
      - The listing must have status 'available' or 'partially_claimed' at approval time.
      - The listing must have sufficient available_quantity >= requested_quantity.
      - On approval (all in a single atomic transaction):
          * requested_quantity is deducted from listing.available_quantity.
          * If available_quantity reaches 0: listing.status -> 'fully_claimed'.
          * If available_quantity > 0: listing.status -> 'partially_claimed'.
          * request.status -> 'approved'.
          * A PickupRecord is automatically created with a secure 6-digit OTP (valid 30 min).
      - The plain OTP is returned once in this response. The donor must share it
        with the NGO at the time of physical handover for confirmation.
      - A notification is sent to the NGO with approval details (OTP is NOT included).
      - Row-level locks (SELECT ... FOR UPDATE) are used on listing, request, and user
        to prevent concurrent over-allocation under MySQL InnoDB REPEATABLE READ.
      - If pickup record creation fails, the entire transaction is rolled back.
    """
    import secrets
    from decimal import Decimal
    from werkzeug.security import generate_password_hash

    OTP_VALIDITY_MINUTES = 30
    OTP_LENGTH = 6

    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    # Initial existence and preliminary ownership check (before acquiring locks)
    req = db.session.get(DonationRequest, request_id)
    if not req:
        return jsonify({
            "status": "error",
            "message": "Donation request not found."
        }), 404

    listing_check = db.session.get(FoodListing, req.food_listing_id)
    if not listing_check or listing_check.donor_id != user.id:
        return jsonify({
            "status": "error",
            "message": "Donation request not found."
        }), 404

    if req.status != "pending":
        return jsonify({
            "status": "error",
            "message": f"Only pending requests can be approved. Current status is '{req.status}'."
        }), 409

    try:
        # Close the read transaction from prior auth/lookup to establish a fresh
        # transaction for pessimistic locking.
        db.session.commit()

        # Acquire a pessimistic row lock on the food listing to prevent concurrent
        # approval/update races that could cause over-allocation.
        locked_listing = db.session.scalar(
            db.select(FoodListing)
            .where(FoodListing.id == req.food_listing_id)
            .with_for_update()
        )
        if not locked_listing:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Food listing no longer exists."
            }), 404

        # Acquire a pessimistic row lock on the donation request to prevent
        # concurrent double-approval of the same request.
        locked_request = db.session.scalar(
            db.select(DonationRequest)
            .where(DonationRequest.id == request_id)
            .with_for_update()
        )
        if not locked_request:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Donation request no longer exists."
            }), 404

        # Re-verify donor ownership on the locked listing
        locked_donor_user = db.session.scalar(
            db.select(User).where(User.id == user.id).with_for_update()
        )
        if not locked_donor_user:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "User account no longer exists."
            }), 401

        if locked_donor_user.role != "donor" or locked_donor_user.status != "verified":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Access forbidden: Account is not authorized for verified donor operations."
            }), 403

        if locked_listing.donor_id != locked_donor_user.id:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Donation request not found."
            }), 404

        # Re-verify request is still pending inside the lock
        if locked_request.status != "pending":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"Only pending requests can be approved. Current status is '{locked_request.status}'."
            }), 409

        # Verify the listing is still in an approvable state
        if locked_listing.status not in ("available", "partially_claimed"):
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"Food listing is not in an approvable state (current status: '{locked_listing.status}')."
            }), 409

        # Verify sufficient available quantity
        available_qty = Decimal(str(locked_listing.available_quantity))
        requested_qty = Decimal(str(locked_request.requested_quantity))

        if available_qty <= Decimal("0"):
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Food listing has no available quantity remaining."
            }), 409

        if requested_qty > available_qty:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": (
                    f"Requested quantity ({requested_qty}) exceeds currently available quantity "
                    f"({locked_listing.available_quantity} {locked_listing.unit})."
                )
            }), 409

        # Apply quantity deduction and update listing status
        new_available = available_qty - requested_qty
        locked_listing.available_quantity = new_available

        if new_available <= Decimal("0"):
            locked_listing.status = "fully_claimed"
        else:
            locked_listing.status = "partially_claimed"

        # Approve the request and record the timestamp
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        locked_request.status = "approved"
        locked_request.updated_at = now_utc

        # Auto-create PickupRecord in the same transaction.
        # Generate a cryptographically secure 6-digit OTP.
        plain_otp = "".join([str(secrets.randbelow(10)) for _ in range(OTP_LENGTH)])
        otp_hash = generate_password_hash(plain_otp)
        otp_expires_at = now_utc + timedelta(minutes=OTP_VALIDITY_MINUTES)

        pickup = PickupRecord(
            request_id=locked_request.id,
            pickup_otp_hash=otp_hash,
            otp_expires_at=otp_expires_at,
            status="scheduled",
        )
        db.session.add(pickup)

        # Notify the NGO of the approval (OTP is NOT included — communicated in-person)
        ngo_notification = Notification(
            user_id=locked_request.ngo_id,
            title="Donation Request Approved",
            message=(
                f"Your donation request for '{locked_listing.title}' "
                f"({float(requested_qty)} {locked_listing.unit}) has been approved. "
                f"A pickup record has been created. The donor will share the OTP with you "
                f"at the time of physical collection. OTP valid for {OTP_VALIDITY_MINUTES} minutes."
            ),
            type="donation_request",
        )
        db.session.add(ngo_notification)
        db.session.commit()

        logger.info(
            "Donor %d approved donation request %d for listing %d "
            "(approved qty: %s %s, new available: %s, listing status: %s, pickup %d created)",
            locked_donor_user.id,
            locked_request.id,
            locked_listing.id,
            str(requested_qty),
            locked_listing.unit,
            str(new_available),
            locked_listing.status,
            pickup.id,
        )

        return jsonify({
            "status": "success",
            "message": (
                "Donation request approved successfully. A pickup record has been created. "
                "Share the OTP with the NGO at the time of physical handover."
            ),
            "otp": plain_otp,
            "otp_expires_at": otp_expires_at.isoformat(),
            "donation_request": _serialize_donation_request(locked_request)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error(
            "Failed to approve donation request %d: %s", request_id, str(e), exc_info=True
        )
        return jsonify({
            "status": "error",
            "message": "Failed to approve donation request due to an internal server error. Please try again later."
        }), 500


@donor_donation_requests_bp.route("/<int:request_id>/reject", methods=["PATCH"])
@role_required("donor")
@verified_required
def reject_donation_request(request_id):
    """
    PATCH /api/donor/donation-requests/<request_id>/reject
    Allows a verified donor to reject a pending donation request on one of their listings.

    Business Rules:
      - Only requests with status 'pending' can be rejected.
      - The food listing must belong to the authenticated donor.
      - On rejection:
          * request.status -> 'rejected'.
          * listing.available_quantity is NOT modified (pending requests never decremented stock).
          * listing.status is NOT modified.
      - A notification is sent to the NGO.
      - Row-level lock (SELECT ... FOR UPDATE) is used on the request row.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    # Initial existence and preliminary ownership check (before acquiring lock)
    req = db.session.get(DonationRequest, request_id)
    if not req:
        return jsonify({
            "status": "error",
            "message": "Donation request not found."
        }), 404

    listing_check = db.session.get(FoodListing, req.food_listing_id)
    if not listing_check or listing_check.donor_id != user.id:
        return jsonify({
            "status": "error",
            "message": "Donation request not found."
        }), 404

    if req.status != "pending":
        return jsonify({
            "status": "error",
            "message": f"Only pending requests can be rejected. Current status is '{req.status}'."
        }), 409

    try:
        # Close the read transaction from prior auth/lookup to establish a fresh
        # transaction for pessimistic locking.
        db.session.commit()

        # Acquire pessimistic lock on the donor's user row (live auth revalidation)
        locked_donor_user = db.session.scalar(
            db.select(User).where(User.id == user.id).with_for_update()
        )
        if not locked_donor_user:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "User account no longer exists."
            }), 401

        if locked_donor_user.role != "donor" or locked_donor_user.status != "verified":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Access forbidden: Account is not authorized for verified donor operations."
            }), 403

        # Acquire a pessimistic row lock on the donation request to prevent
        # concurrent double-rejection or cross-action races.
        locked_request = db.session.scalar(
            db.select(DonationRequest)
            .where(DonationRequest.id == request_id)
            .with_for_update()
        )
        if not locked_request:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Donation request no longer exists."
            }), 404

        # Re-verify ownership on the locked request via the listing
        locked_listing = db.session.get(FoodListing, locked_request.food_listing_id)
        if not locked_listing or locked_listing.donor_id != locked_donor_user.id:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Donation request not found."
            }), 404

        # Re-verify request is still pending inside the lock
        if locked_request.status != "pending":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"Only pending requests can be rejected. Current status is '{locked_request.status}'."
            }), 409

        # Reject the request and record the timestamp
        # Invariant: No change to listing.available_quantity or listing.status
        locked_request.status = "rejected"
        locked_request.updated_at = datetime.now(timezone.utc).replace(tzinfo=None)

        # Notify the NGO of the rejection
        ngo_notification = Notification(
            user_id=locked_request.ngo_id,
            title="Donation Request Rejected",
            message=(
                f"Your donation request for '{locked_listing.title}' "
                f"({float(locked_request.requested_quantity)} {locked_listing.unit}) has been rejected."
            ),
            type="donation_request",
        )
        db.session.add(ngo_notification)
        db.session.commit()

        logger.info(
            "Donor %d rejected donation request %d for listing %d",
            locked_donor_user.id,
            locked_request.id,
            locked_listing.id,
        )

        return jsonify({
            "status": "success",
            "message": "Donation request rejected successfully.",
            "donation_request": _serialize_donation_request(locked_request)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error(
            "Failed to reject donation request %d: %s", request_id, str(e), exc_info=True
        )
        return jsonify({
            "status": "error",
            "message": "Failed to reject donation request due to an internal server error. Please try again later."
        }), 500
