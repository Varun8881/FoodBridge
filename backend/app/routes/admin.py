import logging
import calendar
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from database.db import db
from app.models.user import User
from app.models.donor_profile import DonorProfile
from app.models.ngo_profile import NgoProfile
from app.models.food_listing import FoodListing
from app.models.donation_request import DonationRequest
from app.models.pickup_record import PickupRecord
from app.models.audit_log import AuditLog
from app.models.notification import Notification
from app.utils.auth import (
    role_required,
    verified_required,
    _get_current_authenticated_user,
)
from app.schemas.admin_schemas import (
    AdminUserQuerySchema,
    AdminStatusActionSchema,
    AdminFoodListingQuerySchema,
    AdminModerateListingSchema,
    AdminDateRangeQuerySchema,
    AdminYearQuerySchema,
    AdminActivityRankingQuerySchema,
)

logger = logging.getLogger(__name__)

admin_bp = Blueprint("admin", __name__)
query_schema = AdminUserQuerySchema()
action_schema = AdminStatusActionSchema()
listing_query_schema = AdminFoodListingQuerySchema()
moderate_listing_schema = AdminModerateListingSchema()
date_range_schema = AdminDateRangeQuerySchema()
year_schema = AdminYearQuerySchema()
ranking_schema = AdminActivityRankingQuerySchema()


def _get_client_ip() -> str:
    """Extract client IP address for audit logging, truncated to 45 chars for IPv6."""
    if request.headers.get("X-Forwarded-For"):
        return request.headers.get("X-Forwarded-For").split(",")[0].strip()[:45]
    return (request.remote_addr or "127.0.0.1")[:45]


def _serialize_user(u: User, include_profiles: bool = False) -> dict:
    """
    Safely serialize a user record, strictly suppressing password hashes
    and private authentication internals.
    """
    data = {
        "id": u.id,
        "email": u.email,
        "full_name": u.full_name,
        "phone": u.phone,
        "role": u.role,
        "status": u.status,
        "created_at": u.created_at.isoformat() if u.created_at else None,
        "updated_at": u.updated_at.isoformat() if u.updated_at else None,
    }

    if u.role == "donor" and u.donor_profile:
        data["organization_name"] = u.donor_profile.organization_name
        data["org_type"] = u.donor_profile.org_type
        data["city"] = u.donor_profile.city
        if include_profiles:
            data["donor_profile"] = u.donor_profile.to_dict()
    elif u.role == "ngo" and u.ngo_profile:
        data["organization_name"] = u.ngo_profile.ngo_name
        data["city"] = u.ngo_profile.city
        if include_profiles:
            data["ngo_profile"] = u.ngo_profile.to_dict()

    return data


# ---------------------------------------------------------------------------
# GET /api/admin/dashboard
# ---------------------------------------------------------------------------

@admin_bp.route("/dashboard", methods=["GET"])
@role_required("admin")
@verified_required
def get_dashboard_statistics():
    """
    GET /api/admin/dashboard
    Returns high-level platform summary statistics computed via SQL aggregates.
    Exclusively accessible to verified administrators.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        # User aggregates
        total_users = db.session.scalar(db.select(db.func.count(User.id))) or 0
        total_donors = db.session.scalar(db.select(db.func.count(User.id)).where(User.role == "donor")) or 0
        total_ngos = db.session.scalar(db.select(db.func.count(User.id)).where(User.role == "ngo")) or 0
        pending_donors = db.session.scalar(
            db.select(db.func.count(User.id)).where(User.role == "donor", User.status == "pending")
        ) or 0
        pending_ngos = db.session.scalar(
            db.select(db.func.count(User.id)).where(User.role == "ngo", User.status == "pending")
        ) or 0
        verified_users = db.session.scalar(db.select(db.func.count(User.id)).where(User.status == "verified")) or 0
        rejected_users = db.session.scalar(db.select(db.func.count(User.id)).where(User.status == "rejected")) or 0
        suspended_users = db.session.scalar(db.select(db.func.count(User.id)).where(User.status == "suspended")) or 0

        # Food listing aggregates
        total_food_listings = db.session.scalar(db.select(db.func.count(FoodListing.id))) or 0
        active_food_listings = db.session.scalar(
            db.select(db.func.count(FoodListing.id)).where(
                FoodListing.status.in_(["available", "partially_claimed"])
            )
        ) or 0

        # Donation request aggregates
        total_donation_requests = db.session.scalar(db.select(db.func.count(DonationRequest.id))) or 0
        pending_donation_requests = db.session.scalar(
            db.select(db.func.count(DonationRequest.id)).where(DonationRequest.status == "pending")
        ) or 0

        # Pickup aggregates
        completed_pickups = db.session.scalar(
            db.select(db.func.count(PickupRecord.id)).where(PickupRecord.status == "completed")
        ) or 0

        return jsonify({
            "status": "success",
            "dashboard": {
                "total_users": total_users,
                "total_donors": total_donors,
                "total_ngos": total_ngos,
                "pending_donor_accounts": pending_donors,
                "pending_ngo_accounts": pending_ngos,
                "verified_users": verified_users,
                "rejected_users": rejected_users,
                "suspended_users": suspended_users,
                "total_food_listings": total_food_listings,
                "active_food_listings": active_food_listings,
                "total_donation_requests": total_donation_requests,
                "pending_donation_requests": pending_donation_requests,
                "completed_pickups": completed_pickups,
            }
        }), 200

    except Exception as e:
        logger.error("Failed to fetch admin dashboard statistics: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to load dashboard statistics due to an internal server error."
        }), 500


# ---------------------------------------------------------------------------
# GET /api/admin/users
# ---------------------------------------------------------------------------

@admin_bp.route("/users", methods=["GET"])
@role_required("admin")
@verified_required
def list_users():
    """
    GET /api/admin/users
    Lists users with pagination, optional role/status filters, and search by name/email.
    Orders newest users first.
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
    role_filter = params.get("role")
    status_filter = params.get("status")
    search_query = params.get("search")

    stmt = db.select(User)

    if role_filter:
        stmt = stmt.where(User.role == role_filter)

    if status_filter:
        stmt = stmt.where(User.status == status_filter)

    if search_query:
        search_term = f"%{search_query.strip()}%"
        stmt = stmt.where(
            db.or_(
                User.email.ilike(search_term),
                User.full_name.ilike(search_term)
            )
        )

    count_stmt = db.select(db.func.count()).select_from(stmt.subquery())
    total_items = db.session.scalar(count_stmt) or 0

    stmt = stmt.order_by(User.created_at.desc(), User.id.desc())
    stmt = stmt.offset((page - 1) * per_page).limit(per_page)

    users = db.session.scalars(stmt).all()
    total_pages = (total_items + per_page - 1) // per_page if total_items > 0 else 1

    return jsonify({
        "status": "success",
        "users": [_serialize_user(u, include_profiles=False) for u in users],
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
# GET /api/admin/users/<user_id>
# ---------------------------------------------------------------------------

@admin_bp.route("/users/<int:user_id>", methods=["GET"])
@role_required("admin")
@verified_required
def get_user_details(user_id):
    """
    GET /api/admin/users/<user_id>
    Returns user details along with full donor or NGO profile data.
    Never exposes password hashes or private credentials.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    target_user = db.session.get(User, user_id)
    if not target_user:
        return jsonify({
            "status": "error",
            "message": "User not found."
        }), 404

    return jsonify({
        "status": "success",
        "user": _serialize_user(target_user, include_profiles=True)
    }), 200


# ---------------------------------------------------------------------------
# PATCH /api/admin/users/<user_id>/verify
# ---------------------------------------------------------------------------

@admin_bp.route("/users/<int:user_id>/verify", methods=["PATCH"])
@role_required("admin")
@verified_required
def verify_user(user_id):
    """
    PATCH /api/admin/users/<user_id>/verify
    Allows an administrator to verify a pending donor or NGO account.

    Business Rules:
      - Administrators cannot verify themselves or modify their own status.
      - Target user must exist and have role 'donor' or 'ngo'.
      - Only accounts with status 'pending' can be verified.
      - Updates target user status to 'verified'.
      - Records an immutable audit log entry in audit_logs table.
      - Dispatches an in-app notification to the target user.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    if user_id == admin_user.id:
        return jsonify({
            "status": "error",
            "message": "Administrators cannot modify their own account status."
        }), 403

    target_user = db.session.get(User, user_id)
    if not target_user:
        return jsonify({
            "status": "error",
            "message": "User not found."
        }), 404

    if target_user.role not in ("donor", "ngo"):
        return jsonify({
            "status": "error",
            "message": f"Only donor and NGO accounts can be verified through this endpoint."
        }), 400

    if target_user.status != "pending":
        return jsonify({
            "status": "error",
            "message": f"Only pending accounts can be verified. Current status is '{target_user.status}'."
        }), 409

    try:
        db.session.commit()

        # Pessimistic lock on target user row
        locked_target = db.session.scalar(
            db.select(User).where(User.id == user_id).with_for_update()
        )
        if not locked_target:
            db.session.rollback()
            return jsonify({"status": "error", "message": "User not found."}), 404

        if locked_target.status != "pending":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"Only pending accounts can be verified. Current status is '{locked_target.status}'."
            }), 409

        previous_status = locked_target.status
        locked_target.status = "verified"
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        locked_target.updated_at = now_utc

        # Record AuditLog
        audit_entry = AuditLog(
            user_id=admin_user.id,
            action="USER_VERIFIED",
            entity_name="User",
            entity_id=locked_target.id,
            details={
                "target_email": locked_target.email,
                "target_role": locked_target.role,
                "previous_status": previous_status,
                "new_status": "verified",
            },
            ip_address=_get_client_ip(),
        )
        db.session.add(audit_entry)

        # Notify the target user
        user_notification = Notification(
            user_id=locked_target.id,
            title="Account Verified",
            message="Your account has been verified by an administrator. You now have full access to platform features.",
            type="general",
        )
        db.session.add(user_notification)
        db.session.commit()

        logger.info(
            "Admin %d verified user %d (%s, role: %s)",
            admin_user.id, locked_target.id, locked_target.email, locked_target.role
        )

        return jsonify({
            "status": "success",
            "message": "User account verified successfully.",
            "user": _serialize_user(locked_target, include_profiles=True)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to verify user %d: %s", user_id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to verify user due to an internal server error."
        }), 500


# ---------------------------------------------------------------------------
# PATCH /api/admin/users/<user_id>/reject
# ---------------------------------------------------------------------------

@admin_bp.route("/users/<int:user_id>/reject", methods=["PATCH"])
@role_required("admin")
@verified_required
def reject_user(user_id):
    """
    PATCH /api/admin/users/<user_id>/reject
    Allows an administrator to reject a pending donor or NGO account.

    Business Rules:
      - Administrators cannot reject themselves.
      - Target user must exist and have role 'donor' or 'ngo'.
      - Only accounts with status 'pending' can be rejected.
      - Accepts an optional rejection reason in the request body.
      - Updates target user status to 'rejected'.
      - Records an audit log entry in audit_logs with reason in details.
      - Dispatches an in-app notification to the target user.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    if user_id == admin_user.id:
        return jsonify({
            "status": "error",
            "message": "Administrators cannot modify their own account status."
        }), 403

    json_data = request.get_json(silent=True) or {}
    try:
        action_data = action_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    rejection_reason = action_data.get("reason") or action_data.get("notes")
    if rejection_reason:
        rejection_reason = rejection_reason.strip()

    target_user = db.session.get(User, user_id)
    if not target_user:
        return jsonify({
            "status": "error",
            "message": "User not found."
        }), 404

    if target_user.role not in ("donor", "ngo"):
        return jsonify({
            "status": "error",
            "message": "Only donor and NGO accounts can be rejected through this endpoint."
        }), 400

    if target_user.status != "pending":
        return jsonify({
            "status": "error",
            "message": f"Only pending accounts can be rejected. Current status is '{target_user.status}'."
        }), 409

    try:
        db.session.commit()

        locked_target = db.session.scalar(
            db.select(User).where(User.id == user_id).with_for_update()
        )
        if not locked_target:
            db.session.rollback()
            return jsonify({"status": "error", "message": "User not found."}), 404

        if locked_target.status != "pending":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"Only pending accounts can be rejected. Current status is '{locked_target.status}'."
            }), 409

        previous_status = locked_target.status
        locked_target.status = "rejected"
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        locked_target.updated_at = now_utc

        audit_details = {
            "target_email": locked_target.email,
            "target_role": locked_target.role,
            "previous_status": previous_status,
            "new_status": "rejected",
        }
        if rejection_reason:
            audit_details["reason"] = rejection_reason

        audit_entry = AuditLog(
            user_id=admin_user.id,
            action="USER_REJECTED",
            entity_name="User",
            entity_id=locked_target.id,
            details=audit_details,
            ip_address=_get_client_ip(),
        )
        db.session.add(audit_entry)

        notif_msg = "Your account verification request was rejected."
        if rejection_reason:
            notif_msg += f" Reason: {rejection_reason}"

        user_notification = Notification(
            user_id=locked_target.id,
            title="Account Verification Rejected",
            message=notif_msg,
            type="general",
        )
        db.session.add(user_notification)
        db.session.commit()

        logger.info(
            "Admin %d rejected user %d (%s, reason: %s)",
            admin_user.id, locked_target.id, locked_target.email, rejection_reason
        )

        return jsonify({
            "status": "success",
            "message": "User account verification rejected.",
            "user": _serialize_user(locked_target, include_profiles=True)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to reject user %d: %s", user_id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to reject user due to an internal server error."
        }), 500


# ---------------------------------------------------------------------------
# PATCH /api/admin/users/<user_id>/suspend
# ---------------------------------------------------------------------------

@admin_bp.route("/users/<int:user_id>/suspend", methods=["PATCH"])
@role_required("admin")
@verified_required
def suspend_user(user_id):
    """
    PATCH /api/admin/users/<user_id>/suspend
    Allows an administrator to suspend a verified or pending donor or NGO account.

    Business Rules:
      - Administrators cannot suspend themselves or other administrators.
      - Target user must exist and have role 'donor' or 'ngo'.
      - Accounts already suspended cannot be suspended again (returns 409).
      - Accepts an optional suspension reason in the request body.
      - Updates target user status to 'suspended'.
      - Records an audit log entry in audit_logs with reason.
      - Dispatches an in-app notification to the target user.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    if user_id == admin_user.id:
        return jsonify({
            "status": "error",
            "message": "Administrators cannot suspend their own account."
        }), 403

    json_data = request.get_json(silent=True) or {}
    try:
        action_data = action_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    suspension_reason = action_data.get("reason") or action_data.get("notes")
    if suspension_reason:
        suspension_reason = suspension_reason.strip()

    target_user = db.session.get(User, user_id)
    if not target_user:
        return jsonify({
            "status": "error",
            "message": "User not found."
        }), 404

    if target_user.role == "admin":
        return jsonify({
            "status": "error",
            "message": "Administrator accounts cannot be suspended via this endpoint."
        }), 403

    if target_user.status == "suspended":
        return jsonify({
            "status": "error",
            "message": "User account is already suspended."
        }), 409

    try:
        db.session.commit()

        locked_target = db.session.scalar(
            db.select(User).where(User.id == user_id).with_for_update()
        )
        if not locked_target:
            db.session.rollback()
            return jsonify({"status": "error", "message": "User not found."}), 404

        if locked_target.status == "suspended":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "User account is already suspended."
            }), 409

        previous_status = locked_target.status
        locked_target.status = "suspended"
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        locked_target.updated_at = now_utc

        audit_details = {
            "target_email": locked_target.email,
            "target_role": locked_target.role,
            "previous_status": previous_status,
            "new_status": "suspended",
        }
        if suspension_reason:
            audit_details["reason"] = suspension_reason

        audit_entry = AuditLog(
            user_id=admin_user.id,
            action="USER_SUSPENDED",
            entity_name="User",
            entity_id=locked_target.id,
            details=audit_details,
            ip_address=_get_client_ip(),
        )
        db.session.add(audit_entry)

        notif_msg = "Your account has been suspended by an administrator."
        if suspension_reason:
            notif_msg += f" Reason: {suspension_reason}"

        user_notification = Notification(
            user_id=locked_target.id,
            title="Account Suspended",
            message=notif_msg,
            type="general",
        )
        db.session.add(user_notification)
        db.session.commit()

        logger.info(
            "Admin %d suspended user %d (%s, previous: %s, reason: %s)",
            admin_user.id, locked_target.id, locked_target.email, previous_status, suspension_reason
        )

        return jsonify({
            "status": "success",
            "message": "User account suspended successfully.",
            "user": _serialize_user(locked_target, include_profiles=True)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to suspend user %d: %s", user_id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to suspend user due to an internal server error."
        }), 500


# ---------------------------------------------------------------------------
# PATCH /api/admin/users/<user_id>/reactivate
# ---------------------------------------------------------------------------

@admin_bp.route("/users/<int:user_id>/reactivate", methods=["PATCH"])
@role_required("admin")
@verified_required
def reactivate_user(user_id):
    """
    PATCH /api/admin/users/<user_id>/reactivate
    Allows an administrator to reactivate an eligible suspended account.

    Business Rules:
      - Administrators cannot reactivate themselves.
      - Target user must exist and have role 'donor' or 'ngo'.
      - Only accounts with status 'suspended' can be reactivated.
      - Status transitions from 'suspended' -> 'verified'.
      - Records an audit log entry in audit_logs.
      - Dispatches an in-app notification to the target user.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    if user_id == admin_user.id:
        return jsonify({
            "status": "error",
            "message": "Administrators cannot modify their own account status."
        }), 403

    json_data = request.get_json(silent=True) or {}
    try:
        action_data = action_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    reactivation_notes = action_data.get("notes") or action_data.get("reason")
    if reactivation_notes:
        reactivation_notes = reactivation_notes.strip()

    target_user = db.session.get(User, user_id)
    if not target_user:
        return jsonify({
            "status": "error",
            "message": "User not found."
        }), 404

    if target_user.role not in ("donor", "ngo"):
        return jsonify({
            "status": "error",
            "message": "Only donor and NGO accounts can be reactivated through this endpoint."
        }), 400

    if target_user.status != "suspended":
        return jsonify({
            "status": "error",
            "message": f"Only suspended accounts can be reactivated. Current status is '{target_user.status}'."
        }), 409

    try:
        db.session.commit()

        locked_target = db.session.scalar(
            db.select(User).where(User.id == user_id).with_for_update()
        )
        if not locked_target:
            db.session.rollback()
            return jsonify({"status": "error", "message": "User not found."}), 404

        if locked_target.status != "suspended":
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": f"Only suspended accounts can be reactivated. Current status is '{locked_target.status}'."
            }), 409

        previous_status = locked_target.status
        locked_target.status = "verified"
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)
        locked_target.updated_at = now_utc

        audit_details = {
            "target_email": locked_target.email,
            "target_role": locked_target.role,
            "previous_status": previous_status,
            "new_status": "verified",
        }
        if reactivation_notes:
            audit_details["notes"] = reactivation_notes

        audit_entry = AuditLog(
            user_id=admin_user.id,
            action="USER_REACTIVATED",
            entity_name="User",
            entity_id=locked_target.id,
            details=audit_details,
            ip_address=_get_client_ip(),
        )
        db.session.add(audit_entry)

        user_notification = Notification(
            user_id=locked_target.id,
            title="Account Reactivated",
            message="Your account has been reactivated by an administrator. You can now access platform features.",
            type="general",
        )
        db.session.add(user_notification)
        db.session.commit()

        logger.info(
            "Admin %d reactivated user %d (%s, notes: %s)",
            admin_user.id, locked_target.id, locked_target.email, reactivation_notes
        )

        return jsonify({
            "status": "success",
            "message": "User account reactivated successfully.",
            "user": _serialize_user(locked_target, include_profiles=True)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to reactivate user %d: %s", user_id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to reactivate user due to an internal server error."
        }), 500


# ---------------------------------------------------------------------------
# Helper: Serialize Food Listing for Admin View
# ---------------------------------------------------------------------------

def _serialize_food_listing(listing: FoodListing, full_details: bool = False) -> dict:
    """
    Safely serialize a food listing for administrative views.
    Includes listing metadata and donor organization summary without exposing
    private authentication credentials.
    """
    donor = listing.donor
    donor_profile = donor.donor_profile if donor else None

    data = {
        "id": listing.id,
        "title": listing.title,
        "category": listing.category,
        "total_quantity": float(listing.total_quantity) if listing.total_quantity is not None else 0.0,
        "available_quantity": float(listing.available_quantity) if listing.available_quantity is not None else 0.0,
        "unit": listing.unit,
        "prepared_at": listing.prepared_at.isoformat() if listing.prepared_at else None,
        "expiry_time": listing.expiry_time.isoformat() if listing.expiry_time else None,
        "pickup_deadline": listing.pickup_deadline.isoformat() if listing.pickup_deadline else None,
        "status": listing.status,
        "donor_organization_name": donor_profile.organization_name if donor_profile else None,
        "donor_city": donor_profile.city if donor_profile else None,
        "created_at": listing.created_at.isoformat() if listing.created_at else None,
    }

    if full_details:
        data.update({
            "donor_id": listing.donor_id,
            "image_url": listing.image_url,
            "pickup_address": listing.pickup_address,
            "storage_handling_instructions": listing.storage_handling_instructions,
            "updated_at": listing.updated_at.isoformat() if listing.updated_at else None,
            "donor": {
                "id": donor.id,
                "email": donor.email,
                "full_name": donor.full_name,
                "phone": donor.phone,
            } if donor else None,
            "donor_profile": donor_profile.to_dict() if donor_profile else None,
        })

    return data


# ---------------------------------------------------------------------------
# GET /api/admin/food-listings
# ---------------------------------------------------------------------------

@admin_bp.route("/food-listings", methods=["GET"])
@role_required("admin")
@verified_required
def list_food_listings():
    """
    GET /api/admin/food-listings
    Lists food listings for administrators with pagination, category/status filtering,
    title search, organization_name search, and city filtering.
    Orders newest first.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        params = listing_query_schema.load(request.args)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Invalid query parameters.",
            "errors": err.messages
        }), 400

    page = params["page"]
    per_page = params["per_page"]
    status_filter = params.get("status")
    category_filter = params.get("category")
    search_keyword = params.get("search")
    org_name_filter = params.get("organization_name")
    city_filter = params.get("city")

    # Join FoodListing with User and DonorProfile to allow searching/filtering on donor org and city
    stmt = (
        db.select(FoodListing)
        .outerjoin(User, FoodListing.donor_id == User.id)
        .outerjoin(DonorProfile, User.id == DonorProfile.user_id)
    )

    if status_filter:
        stmt = stmt.where(FoodListing.status == status_filter)

    if category_filter:
        stmt = stmt.where(FoodListing.category == category_filter)

    if search_keyword:
        stmt = stmt.where(FoodListing.title.ilike(f"%{search_keyword.strip()}%"))

    if org_name_filter:
        stmt = stmt.where(DonorProfile.organization_name.ilike(f"%{org_name_filter.strip()}%"))

    if city_filter:
        stmt = stmt.where(DonorProfile.city.ilike(f"%{city_filter.strip()}%"))

    # Aggregate count
    count_stmt = db.select(db.func.count(FoodListing.id)).select_from(stmt.subquery())
    total_items = db.session.scalar(count_stmt) or 0

    # Sort newest first, paginate
    stmt = stmt.order_by(FoodListing.created_at.desc(), FoodListing.id.desc())
    stmt = stmt.offset((page - 1) * per_page).limit(per_page)

    listings = db.session.scalars(stmt).all()
    total_pages = (total_items + per_page - 1) // per_page if total_items > 0 else 1

    return jsonify({
        "status": "success",
        "food_listings": [_serialize_food_listing(l, full_details=False) for l in listings],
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
# GET /api/admin/food-listings/<int:listing_id>
# ---------------------------------------------------------------------------

@admin_bp.route("/food-listings/<int:listing_id>", methods=["GET"])
@role_required("admin")
@verified_required
def get_food_listing_details(listing_id):
    """
    GET /api/admin/food-listings/<listing_id>
    Returns complete administrative details for a specific food listing,
    including donor organization information. Never exposes password hashes.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    listing = db.session.get(FoodListing, listing_id)
    if not listing:
        return jsonify({
            "status": "error",
            "message": "Food listing not found."
        }), 404

    return jsonify({
        "status": "success",
        "food_listing": _serialize_food_listing(listing, full_details=True)
    }), 200


# ---------------------------------------------------------------------------
# PATCH /api/admin/food-listings/<int:listing_id>/moderate
# ---------------------------------------------------------------------------

@admin_bp.route("/food-listings/<int:listing_id>/moderate", methods=["PATCH"])
@role_required("admin")
@verified_required
def moderate_food_listing(listing_id):
    """
    PATCH /api/admin/food-listings/<listing_id>/moderate
    Allows an administrator to moderate (cancel) an active food listing.

    Business Rules:
      - Action must be 'cancel'.
      - Only active listings ('available', 'partially_claimed') can be cancelled.
      - Disallows cancelling fully claimed, expired, or already cancelled listings.
      - Does NOT modify available quantity.
      - Does NOT physically delete the listing.
      - Records an audit log entry in audit_logs table.
      - Dispatches an in-app notification to the listing's donor.
      - Runs within a database transaction with row locking.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({
            "status": "error",
            "message": "Request body must be valid JSON."
        }), 400

    try:
        data = moderate_listing_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    action = data["action"]
    reason = data.get("reason")
    if reason:
        reason = reason.strip()

    # Preliminary existence check
    listing = db.session.get(FoodListing, listing_id)
    if not listing:
        return jsonify({
            "status": "error",
            "message": "Food listing not found."
        }), 404

    # Pre-condition: only active listings can be cancelled
    if listing.status not in ("available", "partially_claimed"):
        return jsonify({
            "status": "error",
            "message": (
                f"Cannot moderate food listing with status '{listing.status}'. "
                f"Only active listings (available or partially claimed) can be cancelled."
            )
        }), 409

    try:
        db.session.commit()

        # Pessimistic row locking on food listing
        locked_listing = db.session.scalar(
            db.select(FoodListing).where(FoodListing.id == listing_id).with_for_update()
        )
        if not locked_listing:
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": "Food listing no longer exists."
            }), 404

        # Re-verify status under lock
        if locked_listing.status not in ("available", "partially_claimed"):
            db.session.rollback()
            return jsonify({
                "status": "error",
                "message": (
                    f"Cannot moderate food listing with status '{locked_listing.status}'. "
                    f"Only active listings (available or partially claimed) can be cancelled."
                )
            }), 409

        previous_status = locked_listing.status
        now_utc = datetime.now(timezone.utc).replace(tzinfo=None)

        # Set status to cancelled without modifying available quantity
        locked_listing.status = "cancelled"
        locked_listing.updated_at = now_utc

        # Record audit log entry
        audit_details = {
            "action": action,
            "previous_status": previous_status,
            "new_status": "cancelled",
            "listing_title": locked_listing.title,
            "donor_id": locked_listing.donor_id,
        }
        if reason:
            audit_details["reason"] = reason

        audit_entry = AuditLog(
            user_id=admin_user.id,
            action="LISTING_CANCELLED",
            entity_name="FoodListing",
            entity_id=locked_listing.id,
            details=audit_details,
            ip_address=_get_client_ip(),
        )
        db.session.add(audit_entry)

        # Notify the donor
        notif_msg = f"Your food listing '{locked_listing.title}' has been cancelled by an administrator."
        if reason:
            notif_msg += f" Reason: {reason}"

        donor_notification = Notification(
            user_id=locked_listing.donor_id,
            title="Food Listing Cancelled by Administrator",
            message=notif_msg,
            type="general",
        )
        db.session.add(donor_notification)
        db.session.commit()

        logger.info(
            "Admin %d cancelled food listing %d ('%s', donor: %d, reason: %s)",
            admin_user.id, locked_listing.id, locked_listing.title, locked_listing.donor_id, reason
        )

        return jsonify({
            "status": "success",
            "message": "Food listing cancelled successfully by administrator.",
            "food_listing": _serialize_food_listing(locked_listing, full_details=True)
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to moderate food listing %d: %s", listing_id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to moderate food listing due to an internal server error."
        }), 500


# ===========================================================================
# Phase 8C: Admin Reports and Platform Analytics
# ===========================================================================

# ---------------------------------------------------------------------------
# GET /api/admin/reports/donations
# ---------------------------------------------------------------------------

@admin_bp.route("/reports/donations", methods=["GET"])
@role_required("admin")
@verified_required
def get_donations_overview_report():
    """
    GET /api/admin/reports/donations
    Provides platform-wide donation overview metrics:
      - Total listings, listed quantity, available quantity, and claimed quantity.
      - Total donation requests and breakdown by status (pending, approved, rejected, cancelled, completed).
      - Total completed pickups.
    Supports optional start_date and end_date filters applied consistently to
    entity creation timestamps (created_at).
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        params = date_range_schema.load(request.args)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Invalid date range parameters.",
            "errors": err.messages
        }), 400

    start_date = params.get("start_date")
    end_date = params.get("end_date")

    start_dt = datetime.combine(start_date, datetime.min.time()) if start_date else None
    end_dt = datetime.combine(end_date, datetime.max.time()) if end_date else None

    try:
        # 1. FoodListing metrics
        fl_stmt = db.select(
            db.func.count(FoodListing.id).label("total_listings"),
            db.func.coalesce(db.func.sum(FoodListing.total_quantity), 0).label("total_listed_quantity"),
            db.func.coalesce(db.func.sum(FoodListing.available_quantity), 0).label("total_available_quantity"),
            db.func.coalesce(
                db.func.sum(FoodListing.total_quantity - FoodListing.available_quantity), 0
            ).label("total_claimed_quantity")
        )
        if start_dt:
            fl_stmt = fl_stmt.where(FoodListing.created_at >= start_dt)
        if end_dt:
            fl_stmt = fl_stmt.where(FoodListing.created_at <= end_dt)
        fl_row = db.session.execute(fl_stmt).one()

        # 2. DonationRequest metrics
        dr_stmt = db.select(
            db.func.count(DonationRequest.id).label("total_requests"),
            db.func.coalesce(
                db.func.sum(db.case((DonationRequest.status == "pending", 1), else_=0)), 0
            ).label("pending_requests"),
            db.func.coalesce(
                db.func.sum(db.case((DonationRequest.status == "approved", 1), else_=0)), 0
            ).label("approved_requests"),
            db.func.coalesce(
                db.func.sum(db.case((DonationRequest.status == "rejected", 1), else_=0)), 0
            ).label("rejected_requests"),
            db.func.coalesce(
                db.func.sum(db.case((DonationRequest.status == "cancelled", 1), else_=0)), 0
            ).label("cancelled_requests"),
            db.func.coalesce(
                db.func.sum(db.case((DonationRequest.status == "completed", 1), else_=0)), 0
            ).label("completed_requests"),
        )
        if start_dt:
            dr_stmt = dr_stmt.where(DonationRequest.created_at >= start_dt)
        if end_dt:
            dr_stmt = dr_stmt.where(DonationRequest.created_at <= end_dt)
        dr_row = db.session.execute(dr_stmt).one()

        # 3. Completed pickups count
        pr_stmt = db.select(
            db.func.count(PickupRecord.id).label("completed_pickups")
        ).where(PickupRecord.status == "completed")
        if start_dt:
            pr_stmt = pr_stmt.where(PickupRecord.created_at >= start_dt)
        if end_dt:
            pr_stmt = pr_stmt.where(PickupRecord.created_at <= end_dt)
        completed_pickups = db.session.scalar(pr_stmt) or 0

        return jsonify({
            "status": "success",
            "date_filter": {
                "start_date": start_date.isoformat() if start_date else None,
                "end_date": end_date.isoformat() if end_date else None,
                "date_basis": "created_at of respective entity records"
            },
            "metrics": {
                "total_food_listings": fl_row.total_listings,
                "total_listed_quantity": float(fl_row.total_listed_quantity),
                "total_available_quantity": float(fl_row.total_available_quantity),
                "total_claimed_quantity": float(fl_row.total_claimed_quantity),
                "total_donation_requests": dr_row.total_requests,
                "donation_requests_by_status": {
                    "pending": dr_row.pending_requests,
                    "approved": dr_row.approved_requests,
                    "rejected": dr_row.rejected_requests,
                    "cancelled": dr_row.cancelled_requests,
                    "completed": dr_row.completed_requests,
                },
                "completed_pickups": completed_pickups,
            }
        }), 200

    except Exception as e:
        logger.error("Failed to generate donations report: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to generate donations report due to an internal server error."
        }), 500


# ---------------------------------------------------------------------------
# GET /api/admin/reports/monthly-trends
# ---------------------------------------------------------------------------

@admin_bp.route("/reports/monthly-trends", methods=["GET"])
@role_required("admin")
@verified_required
def get_monthly_trends_report():
    """
    GET /api/admin/reports/monthly-trends
    Provides monthly breakdown for a selected year (defaults to current year):
      - Number of food listings created.
      - Total food quantity listed/donated.
      - Number of donation requests placed.
      - Number of completed pickups.
    Guarantees chronological order (months 1-12) and zero-fills inactive months.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        params = year_schema.load(request.args)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Invalid year parameter.",
            "errors": err.messages
        }), 400

    target_year = params.get("year") or datetime.now(timezone.utc).year

    try:
        # Listings created per month
        fl_monthly = db.session.execute(
            db.select(
                db.extract("month", FoodListing.created_at).label("month"),
                db.func.count(FoodListing.id).label("listing_count"),
                db.func.coalesce(db.func.sum(FoodListing.total_quantity), 0).label("quantity_donated")
            )
            .where(db.extract("year", FoodListing.created_at) == target_year)
            .group_by(db.extract("month", FoodListing.created_at))
        ).all()
        fl_dict = {
            int(r.month): (r.listing_count, float(r.quantity_donated))
            for r in fl_monthly if r.month is not None
        }

        # Donation requests per month
        dr_monthly = db.session.execute(
            db.select(
                db.extract("month", DonationRequest.created_at).label("month"),
                db.func.count(DonationRequest.id).label("request_count")
            )
            .where(db.extract("year", DonationRequest.created_at) == target_year)
            .group_by(db.extract("month", DonationRequest.created_at))
        ).all()
        dr_dict = {
            int(r.month): r.request_count
            for r in dr_monthly if r.month is not None
        }

        # Completed pickups per month
        pickup_date_expr = db.func.coalesce(PickupRecord.actual_pickup_time, PickupRecord.created_at)
        pr_monthly = db.session.execute(
            db.select(
                db.extract("month", pickup_date_expr).label("month"),
                db.func.count(PickupRecord.id).label("completed_count")
            )
            .where(
                PickupRecord.status == "completed",
                db.extract("year", pickup_date_expr) == target_year
            )
            .group_by(db.extract("month", pickup_date_expr))
        ).all()
        pr_dict = {
            int(r.month): r.completed_count
            for r in pr_monthly if r.month is not None
        }

        # Assemble full 12-month series
        monthly_trends = []
        for m in range(1, 13):
            fl_count, fl_qty = fl_dict.get(m, (0, 0.0))
            monthly_trends.append({
                "month": m,
                "month_name": calendar.month_name[m],
                "food_listings_created": fl_count,
                "quantity_donated": fl_qty,
                "donation_requests": dr_dict.get(m, 0),
                "completed_pickups": pr_dict.get(m, 0),
            })

        return jsonify({
            "status": "success",
            "year": target_year,
            "monthly_trends": monthly_trends
        }), 200

    except Exception as e:
        logger.error("Failed to generate monthly trends report: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to generate monthly trends report due to an internal server error."
        }), 500


# ---------------------------------------------------------------------------
# GET /api/admin/reports/organization-activity
# ---------------------------------------------------------------------------

@admin_bp.route("/reports/organization-activity", methods=["GET"])
@role_required("admin")
@verified_required
def get_organization_activity_report():
    """
    GET /api/admin/reports/organization-activity
    Provides donor and NGO platform participation metrics:
      - Total, verified, and pending counts for donors and NGOs.
      - Top active donors ranked by food listings created.
      - Top active NGOs ranked by completed donation requests.
    Supports a configurable limit parameter (default 10, max 50).
    Omits password hashes and private authentication data.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        params = ranking_schema.load(request.args)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Invalid query parameters.",
            "errors": err.messages
        }), 400

    limit = params["limit"]

    try:
        # Organization overview counts
        org_summary = db.session.execute(
            db.select(
                db.func.coalesce(
                    db.func.sum(db.case((User.role == "donor", 1), else_=0)), 0
                ).label("total_donors"),
                db.func.coalesce(
                    db.func.sum(db.case((User.role == "donor") & (User.status == "verified", 1), else_=0)), 0
                ).label("verified_donors"),
                db.func.coalesce(
                    db.func.sum(db.case((User.role == "donor") & (User.status == "pending", 1), else_=0)), 0
                ).label("pending_donors"),
                db.func.coalesce(
                    db.func.sum(db.case((User.role == "ngo", 1), else_=0)), 0
                ).label("total_ngos"),
                db.func.coalesce(
                    db.func.sum(db.case((User.role == "ngo") & (User.status == "verified", 1), else_=0)), 0
                ).label("verified_ngos"),
                db.func.coalesce(
                    db.func.sum(db.case((User.role == "ngo") & (User.status == "pending", 1), else_=0)), 0
                ).label("pending_ngos"),
            )
        ).one()

        # Top active donors based on food listings created
        top_donors_query = (
            db.select(
                User.id.label("user_id"),
                DonorProfile.organization_name,
                DonorProfile.city,
                db.func.count(FoodListing.id).label("listings_count"),
                db.func.coalesce(db.func.sum(FoodListing.total_quantity), 0).label("total_quantity_listed")
            )
            .join(DonorProfile, User.id == DonorProfile.user_id)
            .join(FoodListing, User.id == FoodListing.donor_id)
            .where(User.role == "donor")
            .group_by(User.id, DonorProfile.organization_name, DonorProfile.city)
            .order_by(db.desc("listings_count"), db.desc("total_quantity_listed"))
            .limit(limit)
        )
        top_donors = db.session.execute(top_donors_query).all()

        # Top active NGOs based on completed donation requests
        top_ngos_query = (
            db.select(
                User.id.label("user_id"),
                NgoProfile.ngo_name.label("organization_name"),
                NgoProfile.city,
                db.func.count(DonationRequest.id).label("completed_requests_count"),
                db.func.coalesce(db.func.sum(DonationRequest.requested_quantity), 0).label("total_quantity_received")
            )
            .join(NgoProfile, User.id == NgoProfile.user_id)
            .join(DonationRequest, User.id == DonationRequest.ngo_id)
            .where(User.role == "ngo", DonationRequest.status == "completed")
            .group_by(User.id, NgoProfile.ngo_name, NgoProfile.city)
            .order_by(db.desc("completed_requests_count"), db.desc("total_quantity_received"))
            .limit(limit)
        )
        top_ngos = db.session.execute(top_ngos_query).all()

        return jsonify({
            "status": "success",
            "summary": {
                "donors": {
                    "total": org_summary.total_donors,
                    "verified": org_summary.verified_donors,
                    "pending": org_summary.pending_donors,
                },
                "ngos": {
                    "total": org_summary.total_ngos,
                    "verified": org_summary.verified_ngos,
                    "pending": org_summary.pending_ngos,
                }
            },
            "top_active_donors": [
                {
                    "donor_id": r.user_id,
                    "organization_name": r.organization_name,
                    "city": r.city,
                    "listings_count": r.listings_count,
                    "total_quantity_listed": float(r.total_quantity_listed),
                }
                for r in top_donors
            ],
            "top_active_ngos": [
                {
                    "ngo_id": r.user_id,
                    "organization_name": r.organization_name,
                    "city": r.city,
                    "completed_requests_count": r.completed_requests_count,
                    "total_quantity_received": float(r.total_quantity_received),
                }
                for r in top_ngos
            ]
        }), 200

    except Exception as e:
        logger.error("Failed to generate organization activity report: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to generate organization activity report due to an internal server error."
        }), 500


# ---------------------------------------------------------------------------
# GET /api/admin/reports/food-categories
# ---------------------------------------------------------------------------

@admin_bp.route("/reports/food-categories", methods=["GET"])
@role_required("admin")
@verified_required
def get_food_categories_report():
    """
    GET /api/admin/reports/food-categories
    Provides category-wise distribution metrics:
      - Number of listings per category.
      - Total listed quantity.
      - Total available quantity.
      - Number of completed pickups associated with the category.
    Sorted descending by listing count.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        # Category-wise listing aggregates
        fl_cat_stmt = db.select(
            FoodListing.category,
            db.func.count(FoodListing.id).label("listing_count"),
            db.func.coalesce(db.func.sum(FoodListing.total_quantity), 0).label("total_quantity"),
            db.func.coalesce(db.func.sum(FoodListing.available_quantity), 0).label("available_quantity")
        ).group_by(FoodListing.category)
        fl_cat_rows = db.session.execute(fl_cat_stmt).all()
        cat_map = {
            r.category: {
                "listing_count": r.listing_count,
                "total_quantity": float(r.total_quantity),
                "available_quantity": float(r.available_quantity),
            }
            for r in fl_cat_rows
        }

        # Completed pickups associated with each category
        pr_cat_stmt = (
            db.select(
                FoodListing.category,
                db.func.count(PickupRecord.id).label("completed_pickups")
            )
            .join(DonationRequest, PickupRecord.request_id == DonationRequest.id)
            .join(FoodListing, DonationRequest.food_listing_id == FoodListing.id)
            .where(PickupRecord.status == "completed")
            .group_by(FoodListing.category)
        )
        pr_cat_rows = db.session.execute(pr_cat_stmt).all()
        pickup_map = {r.category: r.completed_pickups for r in pr_cat_rows}

        from app.schemas.food_listing_schemas import VALID_FOOD_CATEGORIES

        categories_report = []
        for cat in VALID_FOOD_CATEGORIES:
            stats = cat_map.get(cat, {"listing_count": 0, "total_quantity": 0.0, "available_quantity": 0.0})
            categories_report.append({
                "category": cat,
                "listing_count": stats["listing_count"],
                "total_quantity": stats["total_quantity"],
                "available_quantity": stats["available_quantity"],
                "completed_pickups": pickup_map.get(cat, 0),
            })

        # Sort by listing_count desc, then total_quantity desc
        categories_report.sort(key=lambda x: (x["listing_count"], x["total_quantity"]), reverse=True)

        return jsonify({
            "status": "success",
            "categories": categories_report
        }), 200

    except Exception as e:
        logger.error("Failed to generate food categories report: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to generate food categories report due to an internal server error."
        }), 500


# ---------------------------------------------------------------------------
# GET /api/admin/reports/pickup-performance
# ---------------------------------------------------------------------------

@admin_bp.route("/reports/pickup-performance", methods=["GET"])
@role_required("admin")
@verified_required
def get_pickup_performance_report():
    """
    GET /api/admin/reports/pickup-performance
    Provides handover and pickup execution metrics:
      - Breakdown by pickup status (scheduled, completed, failed, expired).
      - Overall pickup completion rate (percentage).
      - Average completion turnaround time (in minutes and hours) calculated
        between pickup creation and actual collection confirmation.
    Safely avoids division-by-zero errors when no pickups exist.
    """
    admin_user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        # Status aggregates
        pr_stmt = db.select(
            db.func.count(PickupRecord.id).label("total_pickups"),
            db.func.coalesce(
                db.func.sum(db.case((PickupRecord.status == "scheduled", 1), else_=0)), 0
            ).label("scheduled_pickups"),
            db.func.coalesce(
                db.func.sum(db.case((PickupRecord.status == "completed", 1), else_=0)), 0
            ).label("completed_pickups"),
            db.func.coalesce(
                db.func.sum(db.case((PickupRecord.status == "failed", 1), else_=0)), 0
            ).label("failed_pickups"),
            db.func.coalesce(
                db.func.sum(db.case((PickupRecord.status == "expired", 1), else_=0)), 0
            ).label("expired_pickups"),
        )
        pr_row = db.session.execute(pr_stmt).one()

        total = pr_row.total_pickups
        completed = pr_row.completed_pickups
        scheduled = pr_row.scheduled_pickups
        failed = pr_row.failed_pickups
        expired = pr_row.expired_pickups

        # Completion rate (avoid division by zero)
        completion_rate = round((completed / total * 100.0), 2) if total > 0 else 0.0

        # Average completion duration for completed pickups (in seconds)
        avg_seconds_stmt = db.select(
            db.func.avg(
                db.func.timestampdiff(
                    db.literal_column("SECOND"),
                    PickupRecord.created_at,
                    PickupRecord.actual_pickup_time
                )
            )
        ).where(
            PickupRecord.status == "completed",
            PickupRecord.actual_pickup_time.is_not(None),
            PickupRecord.created_at.is_not(None)
        )
        avg_seconds = db.session.scalar(avg_seconds_stmt)

        avg_completion_minutes = None
        avg_completion_hours = None
        if avg_seconds is not None:
            avg_completion_minutes = round(float(avg_seconds) / 60.0, 2)
            avg_completion_hours = round(float(avg_seconds) / 3600.0, 2)

        return jsonify({
            "status": "success",
            "pickup_performance": {
                "total_pickups": total,
                "completed_pickups": completed,
                "currently_scheduled": scheduled,
                "failed_pickups": failed,
                "expired_pickups": expired,
                "completion_rate_percentage": completion_rate,
                "average_completion_time_minutes": avg_completion_minutes,
                "average_completion_time_hours": avg_completion_hours,
                "time_metric_basis": "difference between created_at and actual_pickup_time for completed pickups"
            }
        }), 200

    except Exception as e:
        logger.error("Failed to generate pickup performance report: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to generate pickup performance report due to an internal server error."
        }), 500
