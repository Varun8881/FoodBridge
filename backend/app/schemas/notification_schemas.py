from marshmallow import Schema, fields, validate, RAISE


class NotificationQuerySchema(Schema):
    """
    Schema for validating query parameters when listing notifications.
    Supports pagination and read/unread filtering.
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
    is_read = fields.Boolean(
        required=False,
        truthy={"true", "True", "1", "t", "yes"},
        falsy={"false", "False", "0", "f", "no"},
        error_messages={"invalid": "is_read must be a valid boolean value (e.g. true, false, 1, 0)."}
    )


class NotificationResponseSchema(Schema):
    """
    Schema for serializing a Notification record.
    Protected fields such as user_id cannot be modified by clients.
    """
    id = fields.Int(dump_only=True)
    user_id = fields.Int(dump_only=True)
    title = fields.Str(dump_only=True)
    message = fields.Str(dump_only=True)
    type = fields.Str(dump_only=True)
    is_read = fields.Bool(dump_only=True)
    created_at = fields.DateTime(dump_only=True)
