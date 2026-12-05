from marshmallow import Schema, fields, validate, ValidationError, RAISE
from app.schemas.food_listing_schemas import VALID_FOOD_CATEGORIES


class NgoFoodListingQuerySchema(Schema):
    """
    Schema for validating query parameters when browsing available food listings.
    Rejects unexpected query parameters strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    page = fields.Int(
        load_default=1,
        validate=validate.Range(min=1, min_inclusive=True, error="Page must be a positive integer (minimum 1).")
    )
    per_page = fields.Int(
        load_default=10,
        validate=validate.Range(min=1, max=50, error="Per page must be between 1 and 50.")
    )
    category = fields.Str(
        required=False,
        validate=validate.OneOf(
            VALID_FOOD_CATEGORIES,
            error=f"Invalid category. Must be one of: {', '.join(VALID_FOOD_CATEGORIES)}."
        )
    )
    city = fields.Str(
        required=False,
        validate=validate.Length(min=1, max=100, error="City filter must be between 1 and 100 characters.")
    )
    search = fields.Str(
        required=False,
        validate=validate.Length(min=1, max=150, error="Search filter must be between 1 and 150 characters.")
    )
