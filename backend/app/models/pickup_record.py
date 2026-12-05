from datetime import datetime, timezone
from database.db import db

def utc_now():
    return datetime.now(timezone.utc)

class PickupRecord(db.Model):
    __tablename__ = "pickup_records"
    __table_args__ = (
        db.Index("confirmed_by", "confirmed_by"),
        db.Index("idx_pickup_status", "status"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    request_id = db.Column(
        db.Integer,
        db.ForeignKey("donation_requests.id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )
    pickup_otp_hash = db.Column(db.String(255), nullable=False)
    otp_expires_at = db.Column(db.DateTime, nullable=False)
    scheduled_pickup_time = db.Column(db.DateTime, nullable=True)
    actual_pickup_time = db.Column(db.DateTime, nullable=True)
    status = db.Column(
        db.Enum(
            "scheduled", "completed", "failed", "expired",
            name="pickup_status_enum"
        ),
        default="scheduled",
        nullable=True
    )
    donor_notes = db.Column(db.Text, nullable=True)
    ngo_notes = db.Column(db.Text, nullable=True)
    confirmed_by = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True
    )
    confirmed_at = db.Column(db.DateTime, nullable=True)
    created_at = db.Column(
        db.DateTime,
        default=utc_now,
        server_default=db.func.current_timestamp(),
        nullable=True
    )
    updated_at = db.Column(
        db.DateTime,
        default=utc_now,
        onupdate=utc_now,
        server_default=db.func.current_timestamp(),
        nullable=True
    )

    # Relationships
    request = db.relationship("DonationRequest", back_populates="pickup_record")
    confirmer = db.relationship(
        "User",
        back_populates="confirmed_pickups",
        foreign_keys=[confirmed_by]
    )

    def to_dict(self):
        """Serialize pickup record safely omitting sensitive pickup_otp_hash."""
        return {
            "id": self.id,
            "request_id": self.request_id,
            "otp_expires_at": self.otp_expires_at.isoformat() if self.otp_expires_at else None,
            "scheduled_pickup_time": self.scheduled_pickup_time.isoformat() if self.scheduled_pickup_time else None,
            "actual_pickup_time": self.actual_pickup_time.isoformat() if self.actual_pickup_time else None,
            "status": self.status,
            "donor_notes": self.donor_notes,
            "ngo_notes": self.ngo_notes,
            "confirmed_by": self.confirmed_by,
            "confirmed_at": self.confirmed_at.isoformat() if self.confirmed_at else None,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<PickupRecord id={self.id} request_id={self.request_id} status='{self.status}'>"
