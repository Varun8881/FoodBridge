import logging
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from database.db import db
from app.models.notification import Notification
from app.utils.auth import (
    jwt_required,
    _get_current_authenticated_user,
)
from app.schemas.notification_schemas import (
    NotificationQuerySchema,
    NotificationResponseSchema,
)

logger = logging.getLogger(__name__)

notifications_bp = Blueprint("notifications", __name__)
query_schema = NotificationQuerySchema()
response_schema = NotificationResponseSchema()


def _serialize_notification(notif: Notification) -> dict:
    """
    Helper to serialize a Notification object into a safe dictionary response.
    """
    return {
        "id": notif.id,
        "user_id": notif.user_id,
        "title": notif.title,
        "message": notif.message,
        "type": notif.type,
        "is_read": bool(notif.is_read),
        "created_at": notif.created_at.isoformat() if notif.created_at else None,
    }


# ---------------------------------------------------------------------------
# GET /api/notifications
# ---------------------------------------------------------------------------

@notifications_bp.route("", methods=["GET"])
@jwt_required()
def list_notifications():
    """
    GET /api/notifications
    Lists notifications for the authenticated user.
    Supports pagination (page, per_page) and optional unread/read filtering (is_read).
    Orders newest notifications first.
    Strictly prevents access to other users' notifications.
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
    is_read_filter = params.get("is_read")

    # Base query strictly restricted to authenticated user
    stmt = db.select(Notification).where(Notification.user_id == user.id)

    if is_read_filter is not None:
        stmt = stmt.where(Notification.is_read == is_read_filter)

    # Count total matching notifications
    count_stmt = db.select(db.func.count()).select_from(stmt.subquery())
    total_items = db.session.scalar(count_stmt) or 0

    # Sort newest first, paginate
    stmt = stmt.order_by(Notification.created_at.desc(), Notification.id.desc())
    stmt = stmt.offset((page - 1) * per_page).limit(per_page)

    notifications = db.session.scalars(stmt).all()
    total_pages = (total_items + per_page - 1) // per_page if total_items > 0 else 1

    return jsonify({
        "status": "success",
        "notifications": [_serialize_notification(n) for n in notifications],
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
# GET /api/notifications/unread-count
# ---------------------------------------------------------------------------

@notifications_bp.route("/unread-count", methods=["GET"])
@jwt_required()
def get_unread_count():
    """
    GET /api/notifications/unread-count
    Returns the total unread notification count for the authenticated user.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    stmt = db.select(db.func.count(Notification.id)).where(
        Notification.user_id == user.id,
        Notification.is_read.is_(False)
    )
    unread_count = db.session.scalar(stmt) or 0

    return jsonify({
        "status": "success",
        "unread_count": unread_count
    }), 200


# ---------------------------------------------------------------------------
# PATCH /api/notifications/<notification_id>/read
# ---------------------------------------------------------------------------

@notifications_bp.route("/<int:notification_id>/read", methods=["PATCH"])
@jwt_required()
def mark_notification_as_read(notification_id):
    """
    PATCH /api/notifications/<notification_id>/read
    Marks a single notification as read.
    Validates ownership: only the user who owns the notification can mark it as read.
    Returns 404 if the notification does not exist or belongs to another user.
    Handles already-read notifications safely and idempotently.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    # Strict ownership check
    notif = db.session.get(Notification, notification_id)
    if not notif or notif.user_id != user.id:
        return jsonify({
            "status": "error",
            "message": "Notification not found."
        }), 404

    # Idempotent update
    if not notif.is_read:
        try:
            notif.is_read = True
            db.session.commit()
            logger.info("User %d marked notification %d as read", user.id, notification_id)
        except Exception as e:
            db.session.rollback()
            logger.error("Failed to mark notification %d as read: %s", notification_id, str(e), exc_info=True)
            return jsonify({
                "status": "error",
                "message": "Failed to update notification due to an internal server error. Please try again later."
            }), 500

    return jsonify({
        "status": "success",
        "message": "Notification marked as read.",
        "notification": _serialize_notification(notif)
    }), 200


# ---------------------------------------------------------------------------
# PATCH /api/notifications/read-all
# ---------------------------------------------------------------------------

@notifications_bp.route("/read-all", methods=["PATCH"])
@jwt_required()
def mark_all_notifications_as_read():
    """
    PATCH /api/notifications/read-all
    Marks all unread notifications belonging to the authenticated user as read.
    Does not affect notifications belonging to any other user.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        # Atomic bulk update restricted strictly to the authenticated user's unread notifications
        stmt = (
            db.update(Notification)
            .where(
                Notification.user_id == user.id,
                Notification.is_read.is_(False)
            )
            .values(is_read=True)
        )
        result = db.session.execute(stmt)
        updated_count = result.rowcount
        db.session.commit()

        logger.info("User %d marked all notifications as read (%d updated)", user.id, updated_count)

        return jsonify({
            "status": "success",
            "message": "All notifications marked as read.",
            "updated_count": updated_count
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to mark all notifications as read for user %d: %s", user.id, str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to update notifications due to an internal server error. Please try again later."
        }), 500
