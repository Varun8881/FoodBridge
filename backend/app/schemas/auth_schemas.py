from marshmallow import Schema, fields, validate, validates, ValidationError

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

class DonorRegisterSchema(Schema):
    email = fields.Email(required=True, error_messages={"required": "Email is required."})
    password = fields.Str(
        required=True,
        validate=validate.Length(min=8, max=128, error="Password must be between 8 and 128 characters.")
    )
    full_name = fields.Str(load_default=None, validate=validate.Length(max=150))
    phone = fields.Str(
        required=True,
        validate=validate.Length(min=5, max=20, error="Phone number must be between 5 and 20 characters.")
    )
    organization_name = fields.Str(
        required=True,
        validate=validate.Length(min=2, max=255, error="Organization name is required.")
    )
    org_type = fields.Str(
        required=True,
        validate=validate.OneOf(VALID_ORG_TYPES, error=f"Invalid org_type. Must be one of: {', '.join(VALID_ORG_TYPES)}.")
    )
    contact_person = fields.Str(
        required=True,
        validate=validate.Length(min=2, max=150, error="Contact person name is required.")
    )
    address = fields.Str(
        required=True,
        validate=validate.Length(min=3, error="Address must be at least 3 characters.")
    )
    city = fields.Str(
        required=True,
        validate=validate.Length(min=2, max=100, error="City must be between 2 and 100 characters.")
    )
    pincode = fields.Str(
        required=True,
        validate=validate.Length(min=3, max=20, error="Pincode must be between 3 and 20 characters.")
    )
    fssai_license_no = fields.Str(load_default=None, validate=validate.Length(max=100))
    role = fields.Str(load_default=None)

    @validates("role")
    def validate_no_admin(self, value, **kwargs):
        if value and value.lower() == "admin":
            raise ValidationError("Public admin registration is strictly prohibited.")


class NgoRegisterSchema(Schema):
    email = fields.Email(required=True, error_messages={"required": "Email is required."})
    password = fields.Str(
        required=True,
        validate=validate.Length(min=8, max=128, error="Password must be between 8 and 128 characters.")
    )
    full_name = fields.Str(load_default=None, validate=validate.Length(max=150))
    phone = fields.Str(
        required=True,
        validate=validate.Length(min=5, max=20, error="Phone number must be between 5 and 20 characters.")
    )
    ngo_name = fields.Str(
        required=True,
        validate=validate.Length(min=2, max=255, error="NGO name is required.")
    )
    registration_number = fields.Str(
        required=True,
        validate=validate.Length(min=2, max=100, error="Registration number is required.")
    )
    contact_person = fields.Str(
        required=True,
        validate=validate.Length(min=2, max=150, error="Contact person name is required.")
    )
    operational_address = fields.Str(
        required=True,
        validate=validate.Length(min=3, error="Operational address must be at least 3 characters.")
    )
    city = fields.Str(
        required=True,
        validate=validate.Length(min=2, max=100, error="City must be between 2 and 100 characters.")
    )
    pincode = fields.Str(
        required=True,
        validate=validate.Length(min=3, max=20, error="Pincode must be between 3 and 20 characters.")
    )
    beneficiary_capacity = fields.Int(
        load_default=0,
        validate=validate.Range(min=0, error="Beneficiary capacity must be non-negative.")
    )
    role = fields.Str(load_default=None)

    @validates("role")
    def validate_no_admin(self, value, **kwargs):
        if value and value.lower() == "admin":
            raise ValidationError("Public admin registration is strictly prohibited.")


class LoginSchema(Schema):
    email = fields.Email(required=True, error_messages={"required": "Email is required."})
    password = fields.Str(required=True, error_messages={"required": "Password is required."})
