import logging
from datetime import datetime, timezone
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
from app.schemas.pickup_schemas import PickupQuerySchema, DonorSchedulePickupSchema

logger = logging.getLogger(__name__)

donor_pickups_bp = Blueprint("donor_pickups", __name__)
query_schema = PickupQuerySchema()
schedule_schema = DonorSchedulePickupSchema()


def _serialize_pickup(pickup):
    """
    Serialize a PickupRecord for the donor's view.
    pickup_otp_hash is never exposed.
    Includes donation request and food listing context with safe NGO info.
    """
    req = pickup.request
    listing = req.food_listing if req else None
    ngo = req.ngo if req else None
    ngo_profile = ngo.ngo_profile if ngo else None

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
        # Food listing context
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
        # NGO context (safe fields only)
        "ngo_organization_name": ngo_profile.ngo_name if ngo_profile else None,
        "ngo_name": ngo_profile.ngo_name if ngo_profile else None,
        "ngo_city": ngo_profile.city if ngo_profile else None,
    }


# ---------------------------------------------------------------------------
# GET /api/donor/pickups
# ---------------------------------------------------------------------------

@donor_pickups_bp.route("", methods=["GET"])
@role_required("donor")
@verified_required
def list_donor_pickups():
    """
    GET /api/donor/pickups
    Lists pickup records associated with the authenticated donor's food listings.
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

    # Join PickupRecord -> DonationRequest -> FoodListing restricted to donor's listings
    stmt = (
        db.select(PickupRecord)
        .join(DonationRequest, PickupRecord.request_id == DonationRequest.id)
        .join(FoodListing, DonationRequest.food_listing_id == FoodListing.id)
        .where(FoodListing.donor_id == user.id)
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
# GET /api/donor/pickups/<pickup_id>
# ---------------------------------------------------------------------------

@donor_pickups_bp.route("/<int:pickup_id>", methods=["GET"])
@role_required("donor")
@verified_required
def get_donor_pickup(pickup_id):
    """
    GET /api/donor/pickups/<pickup_id>
    Returns details of a single pickup record. The food listing associated with the
    donation request must belong to the authenticated donor.
    Returns 404 if not found or not owned.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    pickup = db.session.get(PickupRecord, pickup_id)
    if not pickup:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    req = db.session.get(DonationRequest, pickup.request_id)
    if not req:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    listing = db.session.get(FoodListing, req.food_listing_id)
    if not listing or listing.donor_id != user.id:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    return jsonify({
        "status": "success",
        "pickup": _serialize_pickup(pickup)
    }), 200


# ---------------------------------------------------------------------------
# PATCH /api/donor/pickups/<pickup_id>/schedule
# Donor sets or updates the agreed pickup time and optional notes.
# ---------------------------------------------------------------------------

@donor_pickups_bp.route("/<int:pickup_id>/schedule", methods=["PATCH"])
@role_required("donor")
@verified_required
def schedule_pickup(pickup_id):
    """
    PATCH /api/donor/pickups/<pickup_id>/schedule
    Donor sets or updates the scheduled pickup time for a scheduled pickup record.

    Business Rules:
      - Request body: { "scheduled_pickup_time": "<ISO 8601>", "donor_notes": "<optional>" }
      - Pickup must have status 'scheduled'.
      - The food listing must belong to the authenticated donor.
      - scheduled_pickup_time must be in the future.
      - scheduled_pickup_time must be on or before the listing's pickup_deadline.
      - scheduled_pickup_time must be on or before the listing's expiry_time.
      - Updates pickup.scheduled_pickup_time and optionally pickup.donor_notes.
      - Sends a notification to the NGO with the agreed time.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({"status": "error", "message": "Request body must be valid JSON."}), 400

    try:
        data = schedule_schema.load(json_data)
    except ValidationError as err:
        return jsonify({"status": "error", "message": "Validation failed.", "errors": err.messages}), 400

    scheduled_time = data["scheduled_pickup_time"]
    # Normalize timezone: strip tzinfo for MySQL naive datetime storage
    if hasattr(scheduled_time, "tzinfo") and scheduled_time.tzinfo is not None:
        scheduled_time = scheduled_time.replace(tzinfo=None)

    donor_notes = data.get("donor_notes")
    if donor_notes:
        donor_notes = donor_notes.strip()

    # Preliminary existence and ownership check
    pickup = db.session.get(PickupRecord, pickup_id)
    if not pickup:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    req = db.session.get(DonationRequest, pickup.request_id)
    if not req:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    listing = db.session.get(FoodListing, req.food_listing_id)
    if not listing or listing.donor_id != user.id:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    if pickup.status != "scheduled":
        return jsonify({
            "status": "error",
            "message": f"Only scheduled pickups can have a time set. Current status is '{pickup.status}'."
        }), 409

    # Validate scheduled_time is in the future
    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
    if scheduled_time <= now_utc:
        return jsonify({
            "status": "error",
            "message": "scheduled_pickup_time must be in the future."
        }), 400

    # Validate against listing's pickup_deadline
    if listing.pickup_deadline and scheduled_time > listing.pickup_deadline:
        return jsonify({
            "status": "error",
            "message": (
                f"scheduled_pickup_time ({scheduled_time.isoformat()}) is after the listing's "
                f"pickup deadline ({listing.pickup_deadline.isoformat()})."
            )
        }), 400

    # Validate against listing's expiry_time
    if listing.expiry_time and scheduled_time > listing.expiry_time:
        return jsonify({
            "status": "error",
            "message": (
                f"scheduled_pickup_time ({scheduled_time.isoformat()}) is after the listing's "
                f"expiry time ({listing.expiry_time.isoformat()})."
            )
        }), 400

    try:
        db.session.commit()

        # Live auth revalidation
        locked_user = db.session.scalar(
            db.select(User).where(User.id == user.id).with_for_update()
        )
        if not locked_user:
            db.session.rollback()
            return jsonify({"status": "error", "message": "User account no longer exists."}), 401

        if locked_user.role != "donor" or locked_user.status != "verified":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Access forbidden: Account is not authorized for verified donor operations."
            }), 403

        locked_pickup = db.session.scalar(
            db.select(PickupRecord).where(PickupRecord.id == pickup_id).with_for_update()
        )
        if not locked_pickup:
            db.session.rollback()
            return jsonify({"status": "error", "message": "Pickup record no longer exists."}), 404

        locked_req = db.session.get(DonationRequest, locked_pickup.request_id)
        if not locked_req:
            db.session.rollback()
            return jsonify({"status": "error", "message": "Pickup record not found."}), 404

        locked_listing = db.session.get(FoodListing, locked_req.food_listing_id)
        if not locked_listing or locked_listing.donor_id != locked_user.id:
            db.session.rollback()
            return jsonify({"status": "error", "message": "Pickup record not found."}), 404

        if locked_pickup.status != "scheduled":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"Only scheduled pickups can have a time set. Current status is '{locked_pickup.status}'."
            }), 409

        locked_pickup.scheduled_pickup_time = scheduled_time
        locked_pickup.updated_at = now_utc
        if donor_notes:
            locked_pickup.donor_notes = donor_notes

        # Notify the NGO of the scheduled time
        ngo_notification = Notification(
            user_id=locked_req.ngo_id,
            title="Pickup Time Scheduled",
            message=(
                f"The donor has scheduled a pickup for '{locked_listing.title}' "
                f"at {scheduled_time.strftime('%Y-%m-%d %H:%M UTC')}. "
                f"Please be ready at the pickup address with the OTP at that time."
                + (f" Donor note: {donor_notes}" if donor_notes else "")
            ),
            type="pickup",
        )
        db.session.add(ngo_notification)
        db.session.commit()

        logger.info(
            "Donor %d scheduled pickup %d at %s",
            locked_user.id, locked_pickup.id, scheduled_time.isoformat()
        )

        return jsonify({
            "status": "success",
            "message": "Pickup time scheduled successfully.",
            "pickup": _serialize_pickup(locked_pickup)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to schedule pickup %d: %s", pickup_id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to schedule pickup due to an internal server error. Please try again later."
        }), 500


# ---------------------------------------------------------------------------
# PATCH /api/donor/pickups/<pickup_id>/fail
# Donor marks a scheduled pickup as failed (NGO did not arrive, food went bad, etc.)
# ---------------------------------------------------------------------------

@donor_pickups_bp.route("/<int:pickup_id>/fail", methods=["PATCH"])
@role_required("donor")
@verified_required
def fail_pickup(pickup_id):
    """
    PATCH /api/donor/pickups/<pickup_id>/fail
    Donor marks a scheduled pickup as failed.

    Business Rules:
      - Pickup must have status 'scheduled'.
      - Request body (optional): { "donor_notes": "<reason>" }
      - pickup.status -> 'failed'
      - No quantity is restored to the food listing.
      - A notification is sent to the NGO.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    donor_notes = None
    json_data = request.get_json(silent=True)
    if json_data:
        raw_notes = json_data.get("donor_notes", "")
        if raw_notes and isinstance(raw_notes, str):
            donor_notes = raw_notes.strip()[:1000] or None

    pickup = db.session.get(PickupRecord, pickup_id)
    if not pickup:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    req = db.session.get(DonationRequest, pickup.request_id)
    listing = db.session.get(FoodListing, req.food_listing_id) if req else None
    if not req or not listing or listing.donor_id != user.id:
        return jsonify({"status": "error", "message": "Pickup record not found."}), 404

    if pickup.status != "scheduled":
        return jsonify({
            "status": "error",
            "message": f"Only scheduled pickups can be marked as failed. Current status is '{pickup.status}'."
        }), 409

    try:
        db.session.commit()

        locked_user = db.session.scalar(
            db.select(User).where(User.id == user.id).with_for_update()
        )
        if not locked_user:
            db.session.rollback()
            return jsonify({"status": "error", "message": "User account no longer exists."}), 401

        if locked_user.role != "donor" or locked_user.status != "verified":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Access forbidden: Account is not authorized for verified donor operations."
            }), 403

        locked_pickup = db.session.scalar(
            db.select(PickupRecord).where(PickupRecord.id == pickup_id).with_for_update()
        )
        if not locked_pickup:
            db.session.rollback()
            return jsonify({"status": "error", "message": "Pickup record no longer exists."}), 404

        locked_req = db.session.scalar(
            db.select(DonationRequest).where(DonationRequest.id == locked_pickup.request_id).with_for_update()
        )
        if not locked_req:
            db.session.rollback()
            return jsonify({"status": "error", "message": "Pickup record not found."}), 404

        locked_listing = db.session.get(FoodListing, locked_req.food_listing_id)
        if not locked_listing or locked_listing.donor_id != locked_user.id:
            db.session.rollback()
            return jsonify({"status": "error", "message": "Pickup record not found."}), 404

        if locked_pickup.status != "scheduled":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"Only scheduled pickups can be marked as failed. Current status is '{locked_pickup.status}'."
            }), 409

        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        locked_pickup.status = "failed"
        locked_pickup.updated_at = now_utc
        if donor_notes:
            locked_pickup.donor_notes = donor_notes

        ngo_notification = Notification(
            user_id=locked_req.ngo_id,
            title="Pickup Failed",
            message=(
                f"The pickup for '{locked_listing.title}' has been marked as failed by the donor."
                + (f" Reason: {donor_notes}" if donor_notes else "")
            ),
            type="pickup",
        )
        db.session.add(ngo_notification)
        db.session.commit()

        logger.info(
            "Donor %d marked pickup %d as failed for request %d (listing %d)",
            locked_user.id, locked_pickup.id, locked_req.id, locked_listing.id
        )

        return jsonify({
            "status": "success",
            "message": "Pickup marked as failed.",
            "pickup": _serialize_pickup(locked_pickup)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to mark pickup %d as failed: %s", pickup_id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to update pickup due to an internal server error. Please try again later."
        }), 500
