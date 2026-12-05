from datetime import timezone
from marshmallow import Schema, fields, validate, validates_schema, ValidationError, RAISE

VALID_FOOD_CATEGORIES = [
    "cooked_meals",
    "raw_ingredients",
    "packaged_food",
    "baked_goods",
    "fruits_vegetables",
    "beverages",
    "other",
]

VALID_FOOD_UNITS = [
    "kg",
    "meals",
    "packets",
    "liters",
    "trays",
    "boxes",
]

VALID_FOOD_STATUSES = [
    "available",
    "partially_claimed",
    "fully_claimed",
    "expired",
    "cancelled",
]


def validate_non_empty(value):
    """Ensure string value is not empty or whitespace-only."""
    if value is not None and isinstance(value, str) and not value.strip():
        raise ValidationError("Field cannot be empty or contain only whitespace.")


def normalize_datetime(dt):
    """Normalize datetime to UTC and strip tzinfo for safe comparison and MySQL compatibility."""
    if dt is None:
        return None
    if dt.tzinfo is not None:
        return dt.astimezone(timezone.utc).replace(tzinfo=None)
    return dt


class FoodListingCreateSchema(Schema):
    """
    Schema for creating a new food donation listing.
    Rejects protected and unexpected fields strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    title = fields.Str(
        required=True,
        validate=[validate_non_empty, validate.Length(min=3, max=255, error="Title must be between 3 and 255 characters.")]
    )
    category = fields.Str(
        required=True,
        validate=validate.OneOf(
            VALID_FOOD_CATEGORIES,
            error=f"Invalid category. Must be one of: {', '.join(VALID_FOOD_CATEGORIES)}."
        )
    )
    total_quantity = fields.Decimal(
        required=True,
        as_string=True,
        validate=validate.Range(min=0.01, min_inclusive=True, error="Quantity must be greater than zero.")
    )
    unit = fields.Str(
        required=True,
        validate=validate.OneOf(
            VALID_FOOD_UNITS,
            error=f"Invalid unit. Must be one of: {', '.join(VALID_FOOD_UNITS)}."
        )
    )
    prepared_at = fields.DateTime(
        required=True,
        error_messages={"required": "Preparation time is required.", "invalid": "Invalid preparation datetime format."}
    )
    expiry_time = fields.DateTime(
        required=True,
        error_messages={"required": "Expiry time is required.", "invalid": "Invalid expiry datetime format."}
    )
    pickup_deadline = fields.DateTime(
        required=True,
        error_messages={"required": "Pickup deadline is required.", "invalid": "Invalid pickup deadline datetime format."}
    )
    pickup_address = fields.Str(
        required=True,
        validate=[validate_non_empty, validate.Length(min=3, error="Pickup address must be at least 3 characters.")]
    )
    storage_handling_instructions = fields.Str(
        required=True,
        validate=[validate_non_empty, validate.Length(min=3, error="Storage and handling instructions must be at least 3 characters.")]
    )
    image_url = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500, error="Image URL cannot exceed 500 characters.")
    )

    @validates_schema
    def validate_dates(self, data, **kwargs):
        prepared_at = normalize_datetime(data.get("prepared_at"))
        expiry_time = normalize_datetime(data.get("expiry_time"))
        pickup_deadline = normalize_datetime(data.get("pickup_deadline"))

        if prepared_at and expiry_time and expiry_time <= prepared_at:
            raise ValidationError(
                {"expiry_time": ["Expiry time must be later than preparation time."]}
            )

        if expiry_time and pickup_deadline and pickup_deadline > expiry_time:
            raise ValidationError(
                {"pickup_deadline": ["Pickup deadline cannot be later than expiry time."]}
            )

        if prepared_at and pickup_deadline and pickup_deadline < prepared_at:
            raise ValidationError(
                {"pickup_deadline": ["Pickup deadline cannot be earlier than preparation time."]}
            )


class FoodListingUpdateSchema(Schema):
    """
    Schema for partial or full updates to an existing food donation listing.
    Rejects protected and unexpected fields strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    title = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=3, max=255, error="Title must be between 3 and 255 characters.")]
    )
    category = fields.Str(
        required=False,
        validate=validate.OneOf(
            VALID_FOOD_CATEGORIES,
            error=f"Invalid category. Must be one of: {', '.join(VALID_FOOD_CATEGORIES)}."
        )
    )
    total_quantity = fields.Decimal(
        required=False,
        as_string=True,
        validate=validate.Range(min=0.01, min_inclusive=True, error="Quantity must be greater than zero.")
    )
    unit = fields.Str(
        required=False,
        validate=validate.OneOf(
            VALID_FOOD_UNITS,
            error=f"Invalid unit. Must be one of: {', '.join(VALID_FOOD_UNITS)}."
        )
    )
    prepared_at = fields.DateTime(
        required=False,
        error_messages={"invalid": "Invalid preparation datetime format."}
    )
    expiry_time = fields.DateTime(
        required=False,
        error_messages={"invalid": "Invalid expiry datetime format."}
    )
    pickup_deadline = fields.DateTime(
        required=False,
        error_messages={"invalid": "Invalid pickup deadline datetime format."}
    )
    pickup_address = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=3, error="Pickup address must be at least 3 characters.")]
    )
    storage_handling_instructions = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=3, error="Storage and handling instructions must be at least 3 characters.")]
    )
    image_url = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500, error="Image URL cannot exceed 500 characters.")
    )
