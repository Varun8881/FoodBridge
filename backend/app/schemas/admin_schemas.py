from marshmallow import Schema, fields, validate, validates_schema, ValidationError, RAISE
from app.schemas.food_listing_schemas import (
    VALID_FOOD_CATEGORIES,
    VALID_FOOD_STATUSES,
)

VALID_USER_ROLES = ["donor", "ngo", "admin"]
VALID_USER_STATUSES = ["pending", "verified", "rejected", "suspended"]


class AdminUserQuerySchema(Schema):
    """
    Schema for validating query parameters when listing users in the admin console.
    Supports pagination, role filtering, status filtering, and keyword search.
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
    role = fields.Str(
        required=False,
        validate=validate.OneOf(
            VALID_USER_ROLES,
            error=f"Invalid role. Must be one of: {', '.join(VALID_USER_ROLES)}."
        )
    )
    status = fields.Str(
        required=False,
        validate=validate.OneOf(
            VALID_USER_STATUSES,
            error=f"Invalid status. Must be one of: {', '.join(VALID_USER_STATUSES)}."
        )
    )
    search = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=100, error="Search keyword cannot exceed 100 characters.")
    )


class AdminStatusActionSchema(Schema):
    """
    Schema for validating optional administrator notes or rejection reasons
    when transitioning account status (reject, suspend, reactivate).
    Rejects unexpected fields strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    reason = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500, error="Reason cannot exceed 500 characters.")
    )
    notes = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500, error="Notes cannot exceed 500 characters.")
    )


class AdminFoodListingQuerySchema(Schema):
    """
    Schema for validating query parameters when listing food listings in the admin console.
    Supports pagination, status filtering, category filtering, title search,
    donor organization name search, and city filtering.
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
            VALID_FOOD_STATUSES,
            error=f"Invalid status. Must be one of: {', '.join(VALID_FOOD_STATUSES)}."
        )
    )
    category = fields.Str(
        required=False,
        validate=validate.OneOf(
            VALID_FOOD_CATEGORIES,
            error=f"Invalid category. Must be one of: {', '.join(VALID_FOOD_CATEGORIES)}."
        )
    )
    search = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=100, error="Search keyword cannot exceed 100 characters.")
    )
    organization_name = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=100, error="organization_name cannot exceed 100 characters.")
    )
    city = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=100, error="city cannot exceed 100 characters.")
    )


class AdminModerateListingSchema(Schema):
    """
    Schema for validating the request body when moderating (e.g. cancelling) a food listing.
    Rejects unexpected fields strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    action = fields.Str(
        required=True,
        validate=validate.OneOf(["cancel"], error="Action must be 'cancel'.")
    )
    reason = fields.Str(
        required=False,
        allow_none=True,
        validate=validate.Length(max=500, error="Reason cannot exceed 500 characters.")
    )


class AdminDateRangeQuerySchema(Schema):
    """
    Schema for validating optional start_date and end_date parameters in reports.
    Requires format YYYY-MM-DD. Validates that start_date <= end_date.
    Rejects unexpected query parameters strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    start_date = fields.Date(
        required=False,
        error_messages={"invalid": "start_date must be a valid date in YYYY-MM-DD format."}
    )
    end_date = fields.Date(
        required=False,
        error_messages={"invalid": "end_date must be a valid date in YYYY-MM-DD format."}
    )

    @validates_schema
    def validate_date_range(self, data, **kwargs):
        start = data.get("start_date")
        end = data.get("end_date")
        if start and end and start > end:
            raise ValidationError(
                "start_date cannot be later than end_date.",
                field_name="start_date"
            )


class AdminYearQuerySchema(Schema):
    """
    Schema for validating year query parameter in trend reports.
    Rejects unexpected query parameters strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    year = fields.Int(
        required=False,
        validate=validate.Range(min=2000, max=2100, error="Year must be between 2000 and 2100.")
    )


class AdminActivityRankingQuerySchema(Schema):
    """
    Schema for validating query parameters in organization activity reports.
    Supports a configurable result limit.
    Rejects unexpected query parameters strictly with unknown=RAISE.
    """
    class Meta:
        unknown = RAISE

    limit = fields.Int(
        load_default=10,
        validate=validate.Range(min=1, max=50, error="limit must be a positive integer between 1 and 50.")
    )
