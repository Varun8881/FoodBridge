from marshmallow import Schema, fields, validate, RAISE

VALID_DONATION_REQUEST_STATUSES = [
    "pending",
    "approved",
    "rejected",
    "cancelled",
    "completed",
]


class DonorDonationRequestQuerySchema(Schema):
    """
    Schema for validating query parameters when a donor lists donation requests
    across their food listings.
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
    status = fields.Str(
        required=False,
        validate=validate.OneOf(
            VALID_DONATION_REQUEST_STATUSES,
            error=f"Invalid status. Must be one of: {', '.join(VALID_DONATION_REQUEST_STATUSES)}."
        )
    )
    food_listing_id = fields.Int(
        required=False,
        validate=validate.Range(min=1, min_inclusive=True, error="food_listing_id must be a positive integer.")
    )
