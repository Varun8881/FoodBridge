from datetime import datetime, timezone
from database.db import db

def utc_now():
    return datetime.now(timezone.utc)

class FoodListing(db.Model):
    __tablename__ = "food_listings"
    __table_args__ = (
        db.Index("idx_food_status", "status"),
        db.Index("idx_food_expiry", "expiry_time"),
        db.Index("idx_food_donor", "donor_id"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    donor_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False
    )
    title = db.Column(db.String(255), nullable=False)
    category = db.Column(
        db.Enum(
            "cooked_meals", "raw_ingredients", "packaged_food", "baked_goods",
            "fruits_vegetables", "beverages", "other",
            name="food_category_enum"
        ),
        nullable=False
    )
    total_quantity = db.Column(db.Numeric(10, 2), nullable=False)
    available_quantity = db.Column(db.Numeric(10, 2), nullable=False)
    unit = db.Column(
        db.Enum(
            "kg", "meals", "packets", "liters", "trays", "boxes",
            name="food_unit_enum"
        ),
        nullable=False
    )
    image_url = db.Column(db.String(500), nullable=True)
    prepared_at = db.Column(db.DateTime, nullable=False)
    expiry_time = db.Column(db.DateTime, nullable=False)
    pickup_deadline = db.Column(db.DateTime, nullable=False)
    pickup_address = db.Column(db.Text, nullable=False)
    storage_handling_instructions = db.Column(db.Text, nullable=False)
    status = db.Column(
        db.Enum(
            "available", "partially_claimed", "fully_claimed", "expired", "cancelled",
            name="food_status_enum"
        ),
        default="available",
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
    donor = db.relationship("User", back_populates="food_listings")
    donation_requests = db.relationship(
        "DonationRequest",
        back_populates="food_listing",
        cascade="all, delete-orphan"
    )

    def to_dict(self):
        return {
            "id": self.id,
            "donor_id": self.donor_id,
            "title": self.title,
            "category": self.category,
            "total_quantity": float(self.total_quantity) if self.total_quantity is not None else 0.0,
            "available_quantity": float(self.available_quantity) if self.available_quantity is not None else 0.0,
            "unit": self.unit,
            "image_url": self.image_url,
            "prepared_at": self.prepared_at.isoformat() if self.prepared_at else None,
            "expiry_time": self.expiry_time.isoformat() if self.expiry_time else None,
            "pickup_deadline": self.pickup_deadline.isoformat() if self.pickup_deadline else None,
            "pickup_address": self.pickup_address,
            "storage_handling_instructions": self.storage_handling_instructions,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<FoodListing id={self.id} title='{self.title}' status='{self.status}'>"
