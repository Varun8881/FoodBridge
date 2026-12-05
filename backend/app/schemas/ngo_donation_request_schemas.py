from decimal import Decimal
from marshmallow import Schema, fields, validate, ValidationError, RAISE

VALID_DONATION_REQUEST_STATUSES = [
    "pending",
    "approved",
    "rejected",
    "cancelled",
    "completed",
]


def validate_two_decimal_places(value):
    """
    Validate that requested quantity has at most 2 decimal places.
    Rejects quantities with more than two decimal places (e.g. 10.125, 5.9999, 10.500)
    to protect MySQL NUMERIC(10,2) column precision.
    """
    if value is not None and isinstance(value, Decimal):
        if value.as_tuple().exponent < -2:
            raise ValidationError("Requested quantity cannot have more than 2 decimal places.")


class NgoDonationRequestCreateSchema(Schema):
    """
    Schema for validating NGO donation request creation payloads.
    Rejects unexpected, read-only, and protected fields strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    food_listing_id = fields.Int(
        required=True,
        validate=validate.Range(min=1, min_inclusive=True, error="Food listing ID must be a valid positive integer.")
    )
    requested_quantity = fields.Decimal(
        required=True,
        as_string=True,
        validate=[
            validate.Range(
                min=Decimal("0.01"),
                min_inclusive=True,
                error="Requested quantity must be greater than zero."
            ),
            validate_two_decimal_places,
        ]
    )
    request_notes = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500, error="Request notes cannot exceed 500 characters.")
    )


class NgoDonationRequestQuerySchema(Schema):
    """
    Schema for validating query parameters when listing an NGO's donation requests.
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
