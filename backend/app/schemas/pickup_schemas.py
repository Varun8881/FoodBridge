from marshmallow import Schema, fields, validate, RAISE

VALID_PICKUP_STATUSES = [
    "scheduled",
    "completed",
    "failed",
    "expired",
]


class PickupQuerySchema(Schema):
    """
    Schema for validating query parameters on pickup listing endpoints (donor and NGO).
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
            VALID_PICKUP_STATUSES,
            error=f"Invalid status. Must be one of: {', '.join(VALID_PICKUP_STATUSES)}."
        )
    )


class DonorSchedulePickupSchema(Schema):
    """
    Schema for validating the donor's scheduled pickup time payload.
    The donor sets or updates the agreed pickup time and may add donor notes.
    Rejects unexpected fields strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    scheduled_pickup_time = fields.DateTime(
        required=True,
        format="iso",
        error_messages={"invalid": "scheduled_pickup_time must be a valid ISO 8601 datetime string."}
    )
    donor_notes = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=1000, error="Donor notes cannot exceed 1000 characters.")
    )


class NgoConfirmPickupSchema(Schema):
    """
    Schema for validating the NGO's pickup confirmation payload.
    The NGO submits the OTP received from the donor to confirm physical collection.
    Rejects unexpected fields strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    otp = fields.Str(
        required=True,
        validate=validate.Length(min=1, max=20, error="OTP must be between 1 and 20 characters."),
    )
    ngo_notes = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=1000, error="NGO notes cannot exceed 1000 characters.")
    )
