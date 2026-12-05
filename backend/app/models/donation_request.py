from datetime import datetime, timezone
from database.db import db

def utc_now():
    return datetime.now(timezone.utc)

class DonationRequest(db.Model):
    __tablename__ = "donation_requests"
    __table_args__ = (
        db.Index("idx_request_status", "status"),
        db.Index("idx_request_listing", "food_listing_id"),
        db.Index("idx_request_ngo", "ngo_id"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    food_listing_id = db.Column(
        db.Integer,
        db.ForeignKey("food_listings.id", ondelete="CASCADE"),
        nullable=False
    )
    ngo_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )
    requested_quantity = db.Column(db.Numeric(10, 2), nullable=False)
    request_notes = db.Column(db.Text, nullable=True)
    status = db.Column(
        db.Enum(
            "pending", "approved", "rejected", "cancelled", "completed",
            name="request_status_enum"
        ),
        default="pending",
        nullable=True
    )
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
    food_listing = db.relationship("FoodListing", back_populates="donation_requests")
    ngo = db.relationship("User", back_populates="donation_requests")
    pickup_record = db.relationship(
        "PickupRecord",
        back_populates="request",
        uselist=False,
        cascade="all, delete-orphan"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "food_listing_id": self.food_listing_id,
            "ngo_id": self.ngo_id,
            "requested_quantity": float(self.requested_quantity) if self.requested_quantity is not None else 0.0,
            "request_notes": self.request_notes,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<DonationRequest id={self.id} listing_id={self.food_listing_id} ngo_id={self.ngo_id}>"
