import logging
from decimal import Decimal
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from database.db import db
from app.models.food_listing import FoodListing
from app.utils.auth import (
    role_required,
    verified_required,
    _get_current_authenticated_user,
)
from app.schemas.food_listing_schemas import (
    FoodListingCreateSchema,
    FoodListingUpdateSchema,
    normalize_datetime,
    VALID_FOOD_STATUSES,
)

logger = logging.getLogger(__name__)

food_listings_bp = Blueprint("food_listings", __name__)
create_listing_schema = FoodListingCreateSchema()
update_listing_schema = FoodListingUpdateSchema()

UPDATABLE_LISTING_FIELDS = {
    "title",
    "category",
    "total_quantity",
    "unit",
    "prepared_at",
    "expiry_time",
    "pickup_deadline",
    "pickup_address",
    "storage_handling_instructions",
    "image_url",
}


@food_listings_bp.route("", methods=["POST"])
@role_required("donor")
@verified_required
def create_food_listing():
    """
    POST /api/food-listings
    Allows an authenticated and verified donor to publish a food listing.
    Assigns donor_id strictly from the authenticated JWT user.
    Sets available_quantity equal to total_quantity and status to 'available'.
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
        data = create_listing_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    try:
        qty = Decimal(str(data["total_quantity"]))
        prepared_at = normalize_datetime(data["prepared_at"])
        expiry_time = normalize_datetime(data["expiry_time"])
        pickup_deadline = normalize_datetime(data["pickup_deadline"])

        new_listing = FoodListing(
            donor_id=user.id,
            title=data["title"].strip(),
            category=data["category"].strip(),
            total_quantity=qty,
            available_quantity=qty,
            unit=data["unit"].strip(),
            image_url=data.get("image_url"),
            prepared_at=prepared_at,
            expiry_time=expiry_time,
            pickup_deadline=pickup_deadline,
            pickup_address=data["pickup_address"].strip(),
            storage_handling_instructions=data["storage_handling_instructions"].strip(),
            status="available"
        )

        db.session.add(new_listing)
        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Food listing created successfully.",
            "listing": new_listing.to_dict()
        }), 201

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to create food listing: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to create food listing due to an internal server error. Please try again later."
        }), 500


@food_listings_bp.route("/my-listings", methods=["GET"])
@role_required("donor")
@verified_required
def get_my_listings():
    """
    GET /api/food-listings/my-listings
    Returns only the authenticated donor's listings with pagination, optional status filter,
    and ordered newest listings first.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    try:
        page = max(1, int(request.args.get("page", 1)))
    except (ValueError, TypeError):
        page = 1

    try:
        per_page = min(100, max(1, int(request.args.get("per_page", 10))))
    except (ValueError, TypeError):
        per_page = 10

    status_filter = request.args.get("status")

    query = db.select(FoodListing).where(FoodListing.donor_id == user.id)

    if status_filter:
        status_filter = status_filter.strip().lower()
        if status_filter in VALID_FOOD_STATUSES:
            query = query.where(FoodListing.status == status_filter)

    # Compute total count
    count_query = db.select(db.func.count()).select_from(query.subquery())
    total = db.session.scalar(count_query) or 0

    # Order newest first
    query = query.order_by(FoodListing.created_at.desc(), FoodListing.id.desc())

    # Paginate
    offset = (page - 1) * per_page
    query = query.offset(offset).limit(per_page)
    listings = db.session.scalars(query).all()

    total_pages = (total + per_page - 1) // per_page if total > 0 else 1

    return jsonify({
        "status": "success",
        "listings": [l.to_dict() for l in listings],
        "total": total,
        "page": page,
        "per_page": per_page,
        "pages": total_pages
    }), 200


@food_listings_bp.route("/<int:listing_id>", methods=["GET"])
@role_required("donor")
@verified_required
def get_food_listing(listing_id):
    """
    GET /api/food-listings/<listing_id>
    Returns listing details only if the listing belongs to the authenticated donor.
    Returns 404 for listings belonging to another donor or nonexistent listings.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    listing = db.session.get(FoodListing, listing_id)
    if not listing or listing.donor_id != user.id:
        return jsonify({
            "status": "error",
            "message": "Food listing not found."
        }), 404

    return jsonify({
        "status": "success",
        "listing": listing.to_dict()
    }), 200


@food_listings_bp.route("/<int:listing_id>", methods=["PUT"])
@role_required("donor")
@verified_required
def update_food_listing(listing_id):
    """
    PUT /api/food-listings/<listing_id>
    Allows the owning verified donor to update listing details.
    Enforces ownership check, non-cancellable/expired check, date ordering invariants,
    and quantity integrity.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    listing = db.session.get(FoodListing, listing_id)
    if not listing or listing.donor_id != user.id:
        return jsonify({
            "status": "error",
            "message": "Food listing not found."
        }), 404

    # Do not allow editing cancelled or expired listings
    if listing.status in ["cancelled", "expired"]:
        return jsonify({
            "status": "error",
            "message": f"Cannot update food listing with status '{listing.status}'."
        }), 400

    json_data = request.get_json(silent=True)
    if json_data is None:
        return jsonify({
            "status": "error",
            "message": "Request body must be valid JSON."
        }), 400

    try:
        data = update_listing_schema.load(json_data)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": err.messages
        }), 400

    provided_updates = {k: v for k, v in data.items() if k in UPDATABLE_LISTING_FIELDS}
    if not provided_updates:
        return jsonify({
            "status": "error",
            "message": "No valid listing fields provided for update."
        }), 400

    # Cross-field Date Ordering Invariant Check
    p_at = normalize_datetime(data.get("prepared_at")) or normalize_datetime(listing.prepared_at)
    e_time = normalize_datetime(data.get("expiry_time")) or normalize_datetime(listing.expiry_time)
    p_dead = normalize_datetime(data.get("pickup_deadline")) or normalize_datetime(listing.pickup_deadline)

    date_errors = {}
    if e_time and p_at and e_time <= p_at:
        date_errors["expiry_time"] = ["Expiry time must be later than preparation time."]
    if e_time and p_dead and p_dead > e_time:
        date_errors["pickup_deadline"] = ["Pickup deadline cannot be later than expiry time."]
    if p_at and p_dead and p_dead < p_at:
        date_errors["pickup_deadline"] = ["Pickup deadline cannot be earlier than preparation time."]

    if date_errors:
        return jsonify({
            "status": "error",
            "message": "Validation failed.",
            "errors": date_errors
        }), 400

    try:
        # Quantity integrity validation
        if "total_quantity" in provided_updates:
            new_total = Decimal(str(provided_updates["total_quantity"]))
            claimed_quantity = listing.total_quantity - listing.available_quantity
            if new_total < claimed_quantity:
                return jsonify({
                    "status": "error",
                    "message": f"Total quantity cannot be reduced below already claimed quantity of {claimed_quantity}."
                }), 400
            listing.total_quantity = new_total
            listing.available_quantity = new_total - claimed_quantity

        # Apply other legitimate updates
        if "title" in provided_updates:
            listing.title = provided_updates["title"].strip()
        if "category" in provided_updates:
            listing.category = provided_updates["category"].strip()
        if "unit" in provided_updates:
            listing.unit = provided_updates["unit"].strip()
        if "prepared_at" in provided_updates:
            listing.prepared_at = normalize_datetime(provided_updates["prepared_at"])
        if "expiry_time" in provided_updates:
            listing.expiry_time = normalize_datetime(provided_updates["expiry_time"])
        if "pickup_deadline" in provided_updates:
            listing.pickup_deadline = normalize_datetime(provided_updates["pickup_deadline"])
        if "pickup_address" in provided_updates:
            listing.pickup_address = provided_updates["pickup_address"].strip()
        if "storage_handling_instructions" in provided_updates:
            listing.storage_handling_instructions = provided_updates["storage_handling_instructions"].strip()
        if "image_url" in provided_updates:
            img = provided_updates["image_url"]
            listing.image_url = img.strip() if img else None

        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Food listing updated successfully.",
            "listing": listing.to_dict()
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to update food listing: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to update food listing due to an internal server error. Please try again later."
        }), 500


@food_listings_bp.route("/<int:listing_id>/cancel", methods=["PATCH"])
@role_required("donor")
@verified_required
def cancel_food_listing(listing_id):
    """
    PATCH /api/food-listings/<listing_id>/cancel
    Allows the owning verified donor to cancel their eligible food listing.
    Blocks cancellation if listing is fully claimed, already cancelled, or expired.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    listing = db.session.get(FoodListing, listing_id)
    if not listing or listing.donor_id != user.id:
        return jsonify({
            "status": "error",
            "message": "Food listing not found."
        }), 404

    if listing.status == "fully_claimed":
        return jsonify({
            "status": "error",
            "message": "Cannot cancel a fully claimed food listing."
        }), 400

    if listing.status == "cancelled":
        return jsonify({
            "status": "error",
            "message": "Food listing is already cancelled."
        }), 400

    if listing.status == "expired":
        return jsonify({
            "status": "error",
            "message": "Cannot cancel an expired food listing."
        }), 400

    try:
        listing.status = "cancelled"
        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Food listing cancelled successfully.",
            "listing": listing.to_dict()
        }), 200

    except Exception as e:
        db.session.rollback()
        logger.error("Failed to cancel food listing: %s", str(e), exc_info=True)
        return jsonify({
            "status": "error",
            "message": "Failed to cancel food listing due to an internal server error. Please try again later."
        }), 500
