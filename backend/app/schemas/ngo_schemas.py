from marshmallow import Schema, fields, validate, ValidationError, RAISE


def validate_non_empty(value):
    """Ensure string value is not empty or whitespace-only."""
    if value is not None and isinstance(value, str) and not value.strip():
        raise ValidationError("Field cannot be empty or contain only whitespace.")


class NgoProfileUpdateSchema(Schema):
    """
    Schema for validating NGO profile updates.
    All fields are optional for partial updates, but any supplied field
    must meet non-empty, range, and length constraints.
    Rejects unexpected and protected fields strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    full_name = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=1, max=150, error="Full name must be between 1 and 150 characters.")]
    )
    phone = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=5, max=20, error="Phone number must be between 5 and 20 characters.")]
    )
    ngo_name = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=2, max=255, error="NGO name must be between 2 and 255 characters.")]
    )
    registration_number = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=2, max=100, error="Registration number must be between 2 and 100 characters.")]
    )
    contact_person = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=2, max=150, error="Contact person must be between 2 and 150 characters.")]
    )
    organization_phone = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=5, max=20, error="Organization phone must be between 5 and 20 characters.")]
    )
    operational_address = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=3, error="Operational address must be at least 3 characters.")]
    )
    city = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=2, max=100, error="City must be between 2 and 100 characters.")]
    )
    pincode = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=3, max=20, error="Pincode must be between 3 and 20 characters.")]
    )
    beneficiary_capacity = fields.Int(
        required=False,
        validate=validate.Range(min=1, min_inclusive=True, error="Beneficiary capacity must be a positive integer.")
    )
