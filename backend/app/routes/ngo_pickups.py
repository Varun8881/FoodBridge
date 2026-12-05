import logging
from datetime import datetime, timezone
from werkzeug.security import check_password_hash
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
from app.schemas.pickup_schemas import PickupQuerySchema, NgoConfirmPickupSchema

logger = logging.getLogger(__name__)

ngo_pickups_bp = Blueprint("ngo_pickups", __name__)
query_schema = PickupQuerySchema()
confirm_schema = NgoConfirmPickupSchema()


def _serialize_pickup(pickup):
    """
    Serialize a PickupRecord for the NGO's view.
    pickup_otp_hash is never exposed.
    Includes donation request and food listing context with safe donor info.
    pickup_address is included so the NGO can navigate to the collection point.
    """
    req = pickup.request
    listing = req.food_listing if req else None
    donor = listing.donor if listing else None
    donor_profile = donor.donor_profile if donor else None

    return {
        "id": pickup.id,
        "request_id": pickup.request_id,
        "otp_expires_at": pickup.otp_expires_at.isoformat() if pickup.otp_expires_at else None,
        "scheduled_pickup_time": pickup.scheduled_pickup_time.isoformat() if pickup.scheduled_pickup_time else None,
        "actual_pickup_time": pickup.actual_pickup_time.isoformat() if pickup.actual_pickup_time else None,
        "status": pickup.status,
        "donor_notes": pickup.donor_notes,
        "ngo_notes": pickup.ngo_notes,
        "confirmed_by": pickup.confirmed_by,
        "confirmed_at": pickup.confirmed_at.isoformat() if pickup.confirmed_at else None,
        "created_at": pickup.created_at.isoformat() if pickup.created_at else None,
        "updated_at": pickup.updated_at.isoformat() if pickup.updated_at else None,
        # Donation request context
        "donation_request": {
            "id": req.id,
            "food_listing_id": req.food_listing_id,
            "ngo_id": req.ngo_id,
            "requested_quantity": float(req.requested_quantity) if req and req.requested_quantity is not None else 0.0,
            "request_notes": req.request_notes,
            "status": req.status,
        } if req else None,
        # Food listing context (pickup_address exposed for NGO navigation)
        "food_listing": {
            "id": listing.id,
            "title": listing.title,
            "category": listing.category,
            "unit": listing.unit,
            "total_quantity": float(listing.total_quantity) if listing.total_quantity is not None else 0.0,
            "available_quantity": float(listing.available_quantity) if listing.available_quantity is not None else 0.0,
            "pickup_address": listing.pickup_address,
            "storage_handling_instructions": listing.storage_handling_instructions,
            "expiry_time": listing.expiry_time.isoformat() if listing.expiry_time else None,
            "pickup_deadline": listing.pickup_deadline.isoformat() if listing.pickup_deadline else None,
        } if listing else None,
        # Donor org context (safe fields only — no phone, no personal address)
        "donor_organization_name": donor_profile.organization_name if donor_profile else None,
        "donor_city": donor_profile.city if donor_profile else None,
    }


# ---------------------------------------------------------------------------
# GET /api/ngo/pickups
# ---------------------------------------------------------------------------

@ngo_pickups_bp.route("", methods=["GET"])
@role_required("ngo")
@verified_required
def list_ngo_pickups():
    """
    GET /api/ngo/pickups
    Lists pickup records for donation requests submitted by the authenticated NGO.
    Supports optional status filtering and pagination. Orders newest first.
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

    # Join PickupRecord -> DonationRequest restricted to this NGO's requests
    stmt = (
        db.select(PickupRecord)
        .join(DonationRequest, PickupRecord.request_id == DonationRequest.id)
        .where(DonationRequest.ngo_id == user.id)
    )

    if status_filter:
        stmt = stmt.where(PickupRecord.status == status_filter)

    count_stmt = db.select(db.func.count()).select_from(stmt.subquery())
    total_items = db.session.scalar(count_stmt) or 0

    stmt = stmt.order_by(PickupRecord.created_at.desc(), PickupRecord.id.desc())
    stmt = stmt.offset((page - 1) * per_page).limit(per_page)

    pickups = db.session.scalars(stmt).all()
    total_pages = (total_items + per_page - 1) // per_page if total_items > 0 else 1

    return jsonify({
        "status": "success",
        "pickups": [_serialize_pickup(p) for p in pickups],
        "pagination": {
            "page": page,
            "per_page": per_page,
            "total_items": total_items,
            "total_pages": total_pages,
            "has_next": page < total_pages,
            "has_prev": page > 1,
        }
    }), 200


# ---------------------------------------------------------------------------
# GET /api/ngo/pickups/<pickup_id>
# ---------------------------------------------------------------------------

@ngo_pickups_bp.route("/<int:pickup_id>", methods=["GET"])
@role_required("ngo")
@verified_required
def get_ngo_pickup(pickup_id):
    """
    GET /api/ngo/pickups/<pickup_id>
    Returns details of a single pickup record. The donation request must belong to the NGO.
    Returns 404 if not found or not owned.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    pickup = db.session.get(PickupRecord, pickup_id)
    if not pickup:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    req = db.session.get(DonationRequest, pickup.request_id)
    if not req or req.ngo_id != user.id:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    return jsonify({
        "status": "success",
        "pickup": _serialize_pickup(pickup)
    }), 200


# ---------------------------------------------------------------------------
# PATCH /api/ngo/pickups/<pickup_id>/confirm
# NGO submits the OTP received from the donor to confirm physical collection.
# ---------------------------------------------------------------------------

@ngo_pickups_bp.route("/<int:pickup_id>/confirm", methods=["PATCH"])
@role_required("ngo")
@verified_required
def confirm_pickup(pickup_id):
    """
    PATCH /api/ngo/pickups/<pickup_id>/confirm
    NGO confirms physical collection by submitting the OTP shared by the donor.

    Business Rules:
      - Request body: { "otp": "<6-digit>", "ngo_notes": "<optional>" }
      - The donation request must belong to the authenticated NGO.
      - Pickup must have status 'scheduled'.
      - The OTP must match the stored hash and must not be expired.
      - On success:
          * pickup.status -> 'completed'
          * pickup.actual_pickup_time -> now (UTC)
          * pickup.confirmed_by -> NGO user id
          * pickup.confirmed_at -> now (UTC)
          * pickup.ngo_notes -> supplied value (optional)
          * donation_request.status -> 'completed'
      - A notification is sent to the donor.
      - Row-level locks on pickup and request prevent concurrent double-confirmation.
      - Donors cannot confirm on behalf of the NGO (enforced by @role_required("ngo")).
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({"status": "error", "message": "Request body must be valid JSON."}), 400

    try:
        data = confirm_schema.load(json_data)
    except ValidationError as err:
        return jsonify({"status": "error", "message": "Validation failed.", "errors": err.messages}), 400

    plain_otp = data["otp"]
    ngo_notes = data.get("ngo_notes")
    if ngo_notes:
        ngo_notes = ngo_notes.strip()

    # Preliminary existence and NGO ownership check
    pickup = db.session.get(PickupRecord, pickup_id)
    if not pickup:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    req = db.session.get(DonationRequest, pickup.request_id)
    if not req or req.ngo_id != user.id:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    if pickup.status != "scheduled":
        return jsonify({
            "status": "error",
            "message": f"Only scheduled pickups can be confirmed. Current status is '{pickup.status}'."
        }), 409

    try:
        db.session.commit()

        # Live NGO auth revalidation
        locked_user = db.session.scalar(
            db.select(User).where(User.id == user.id).with_for_update()
        )
        if not locked_user:
            db.session.rollback()
            return jsonify({"status": "error", "message": "User account no longer exists."}), 401

        if locked_user.role != "ngo" or locked_user.status != "verified":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Access forbidden: Account is not authorized for verified NGO operations."
            }), 403

        # Lock the pickup row to prevent concurrent double-confirmation
        locked_pickup = db.session.scalar(
            db.select(PickupRecord).where(PickupRecord.id == pickup_id).with_for_update()
        )
        if not locked_pickup:
            db.session.rollback()
            return jsonify({"status": "error", "message": "Pickup record no longer exists."}), 404

        # Lock the donation request row for status transition to 'completed'
        locked_req = db.session.scalar(
            db.select(DonationRequest).where(DonationRequest.id == locked_pickup.request_id).with_for_update()
        )
        if not locked_req:
            db.session.rollback()
            return jsonify({"status": "error", "message": "Pickup record not found."}), 404

        # Re-verify NGO ownership inside lock
        if locked_req.ngo_id != locked_user.id:
            db.session.rollback()
            return jsonify({"status": "error", "message": "Pickup record not found."}), 404

        # Re-verify status inside lock
        if locked_pickup.status != "scheduled":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"Only scheduled pickups can be confirmed. Current status is '{locked_pickup.status}'."
            }), 409

        # Check OTP expiry
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        if locked_pickup.otp_expires_at and now_utc > locked_pickup.otp_expires_at:
            # Persist the expired status and return an informative error
            locked_pickup.status = "expired"
            locked_pickup.updated_at = now_utc
            db.session.commit()
            return jsonify({
                "status": "error",
                "message": (
                    "The pickup OTP has expired. The donor must generate a new OTP "
                    "by re-approving or contacting support."
                )
            }), 409

        # Verify OTP using constant-time comparison against stored hash
        if not check_password_hash(locked_pickup.pickup_otp_hash, plain_otp):
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Invalid OTP. Please verify the code with the donor and try again."
            }), 400

        # Mark pickup completed
        locked_pickup.status = "completed"
        locked_pickup.actual_pickup_time = now_utc
        locked_pickup.confirmed_by = locked_user.id
        locked_pickup.confirmed_at = now_utc
        locked_pickup.updated_at = now_utc
        if ngo_notes:
            locked_pickup.ngo_notes = ngo_notes

        # Mark the donation request as completed
        locked_req.status = "completed"
        locked_req.updated_at = now_utc

        # Retrieve the listing to notify the donor
        locked_listing = db.session.get(FoodListing, locked_req.food_listing_id)

        # Notify the donor that collection was completed
        donor_notification = Notification(
            user_id=locked_listing.donor_id if locked_listing else locked_req.food_listing_id,
            title="Pickup Completed",
            message=(
                f"The NGO has confirmed collection of "
                f"'{locked_listing.title if locked_listing else 'your listing'}'. "
                f"Actual pickup time: {now_utc.strftime('%Y-%m-%d %H:%M UTC')}."
                + (f" NGO note: {ngo_notes}" if ngo_notes else "")
            ),
            type="pickup",
        )
        db.session.add(donor_notification)
        db.session.commit()

        logger.info(
            "NGO %d confirmed pickup %d for request %d at %s",
            locked_user.id, locked_pickup.id, locked_req.id, now_utc.isoformat()
        )

        return jsonify({
            "status": "success",
            "message": "Pickup confirmed successfully. Donation request marked as completed.",
            "pickup": _serialize_pickup(locked_pickup)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to confirm pickup %d: %s", pickup_id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to confirm pickup due to an internal server error. Please try again later."
        }), 500
