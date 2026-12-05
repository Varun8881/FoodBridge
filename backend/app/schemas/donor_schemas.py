from marshmallow import Schema, fields, validate, ValidationError, RAISE

VALID_ORG_TYPES = [
    "restaurant",
    "hotel",
    "bakery",
    "banquet",
    "caterer",
    "supermarket",
    "individual",
    "other",
]


def validate_non_empty(value):
    """Ensure string value is not empty or whitespace-only."""
    if value is not None and isinstance(value, str) and not value.strip():
        raise ValidationError("Field cannot be empty or contain only whitespace.")


class DonorProfileUpdateSchema(Schema):
    """
    Schema for validating donor profile updates.
    All fields are optional for partial updates, but any supplied field
    must meet non-empty and length constraints.
    Strictly raises ValidationError (HTTP 400) on any unknown or protected fields
    (such as role, status, email, password, password_hash, user_id).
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
    organization_name = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=2, max=255, error="Organization name must be between 2 and 255 characters.")]
    )
    org_type = fields.Str(
        required=False,
        validate=[
            validate_non_empty,
            validate.OneOf(
                VALID_ORG_TYPES,
                error=f"Invalid organization type. Must be one of: {', '.join(VALID_ORG_TYPES)}."
            )
        ]
    )
    contact_person = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=2, max=150, error="Contact person must be between 2 and 150 characters.")]
    )
    organization_phone = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=5, max=20, error="Organization phone must be between 5 and 20 characters.")]
    )
    address = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=3, error="Address must be at least 3 characters.")]
    )
    city = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=2, max=100, error="City must be between 2 and 100 characters.")]
    )
    pincode = fields.Str(
        required=False,
        validate=[validate_non_empty, validate.Length(min=3, max=20, error="Pincode must be between 3 and 20 characters.")]
    )
    fssai_license_no = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=100, error="FSSAI license number cannot exceed 100 characters.")
    )
