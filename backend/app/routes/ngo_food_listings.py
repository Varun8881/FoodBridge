import logging
from datetime import datetime, timezone
from flask import Blueprint, request, jsonify
from marshmallow import ValidationError
from database.db import db
from app.models.food_listing import FoodListing
from app.models.user import User
from app.models.donor_profile import DonorProfile
from app.utils.auth import (
    role_required,
    verified_required,
    _get_current_authenticated_user,
)
from app.schemas.ngo_food_listing_schemas import NgoFoodListingQuerySchema

logger = logging.getLogger(__name__)

ngo_food_listings_bp = Blueprint("ngo_food_listings", __name__)
query_schema = NgoFoodListingQuerySchema()


def _serialize_listing_for_ngo(listing):
    """
    Serializes an available food listing for recipient NGO viewing.
    Excludes private donor details: exact street pickup address, donor phone number,
    and password hashes. Exposes organizational identity, category, quantity,
    and food handling guidance.
    """
    donor_profile = listing.donor.donor_profile if listing.donor else None
    return {
        "id": listing.id,
        "title": listing.title,
        "category": listing.category,
        "total_quantity": float(listing.total_quantity) if listing.total_quantity is not None else 0.0,
        "available_quantity": float(listing.available_quantity) if listing.available_quantity is not None else 0.0,
        "unit": listing.unit,
        "image_url": listing.image_url,
        "prepared_at": listing.prepared_at.isoformat() if listing.prepared_at else None,
        "expiry_time": listing.expiry_time.isoformat() if listing.expiry_time else None,
        "pickup_deadline": listing.pickup_deadline.isoformat() if listing.pickup_deadline else None,
        "storage_handling_instructions": listing.storage_handling_instructions,
        "status": listing.status,
        "donor_organization_name": donor_profile.organization_name if donor_profile else None,
        "donor_organization_type": donor_profile.org_type if donor_profile else None,
        "donor_city": donor_profile.city if donor_profile else None,
        "created_at": listing.created_at.isoformat() if listing.created_at else None,
        "updated_at": listing.updated_at.isoformat() if listing.updated_at else None,
    }


@ngo_food_listings_bp.route("", methods=["GET"])
@role_required("ngo")
@verified_required
def browse_food_listings():
    """
    GET /api/ngo/food-listings
    Allows verified NGOs to browse actively available food donations.
    Enforces active availability filters:
      - status in ('available', 'partially_claimed')
      - available_quantity > 0
      - pickup_deadline > now_utc
      - expiry_time > now_utc
    Supports pagination, category filter, city filter, and title search.
    Orders newest listings first.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    # Validate query parameters
    try:
        params = query_schema.load(request.args)
    except ValidationError as err:
        return jsonify({
            "status": "error",
            "message": "Invalid query parameters.",
            "errors": err.messages
        }), 400

    page = params.get("page", 1)
    per_page = params.get("per_page", 10)
    category = params.get("category")
    city = params.get("city")
    search = params.get("search")

    # Current UTC time for active deadline comparison (naive for MySQL comparison)
    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)

    # Base query joining donor profile for city and organization details
    query = (
        db.select(FoodListing)
        .join(User, FoodListing.donor_id == User.id)
        .join(DonorProfile, User.id == DonorProfile.user_id)
        .where(
            FoodListing.status.in_(["available", "partially_claimed"]),
            FoodListing.available_quantity > 0,
            FoodListing.pickup_deadline > now_utc,
            FoodListing.expiry_time > now_utc,
        )
    )

    # Apply optional category filter
    if category:
        query = query.where(FoodListing.category == category.strip())

    # Apply optional city filter (case-insensitive)
    if city:
        query = query.where(db.func.lower(DonorProfile.city) == city.strip().lower())

    # Apply optional title search (case-insensitive substring)
    if search:
        query = query.where(FoodListing.title.ilike(f"%{search.strip()}%"))

    # Compute total count
    count_query = db.select(db.func.count()).select_from(query.subquery())
    total = db.session.scalar(count_query) or 0

    # Order newest first
    query = query.order_by(FoodListing.created_at.desc(), FoodListing.id.desc())

    # Apply pagination
    offset = (page - 1) * per_page
    query = query.offset(offset).limit(per_page)
    listings = db.session.scalars(query).all()

    total_pages = (total + per_page - 1) // per_page if total > 0 else 1

    return jsonify({
        "status": "success",
        "listings": [_serialize_listing_for_ngo(l) for l in listings],
        "total": total,
        "page": page,
        "per_page": per_page,
        "pages": total_pages
    }), 200


@ngo_food_listings_bp.route("/<int:listing_id>", methods=["GET"])
@role_required("ngo")
@verified_required
def get_available_food_listing(listing_id):
    """
    GET /api/ngo/food-listings/<listing_id>
    Allows a verified NGO to inspect details of a single available food donation.
    Returns HTTP 404 if the listing does not exist, or if it is fully claimed,
    cancelled, expired, has 0 available quantity, or has passed pickup/expiry deadlines.
    Omits private donor address and personal phone numbers for privacy.
    """
    user, error_response = _get_current_authenticated_user()
    if error_response:
        return error_response

    now_utc = datetime.now(timezone.utc).replace(tzinfo=None)

    listing = (
        db.session.query(FoodListing)
        .join(User, FoodListing.donor_id == User.id)
        .join(DonorProfile, User.id == DonorProfile.user_id)
        .filter(
            FoodListing.id == listing_id,
            FoodListing.status.in_(["available", "partially_claimed"]),
            FoodListing.available_quantity > 0,
            FoodListing.pickup_deadline > now_utc,
            FoodListing.expiry_time > now_utc,
        )
        .first()
    )

    if not listing:
        return jsonify({
            "status": "error",
            "message": "Available food listing not found."
        }), 404

    return jsonify({
        "status": "success",
        "listing": _serialize_listing_for_ngo(listing)
    }), 200
