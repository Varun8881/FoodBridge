from datetime import datetime, timezone
from database.db import db

def utc_now():
    return datetime.now(timezone.utc)

class User(db.Model):
    __tablename__ = "users"
    __table_args__ = (
        db.Index("idx_user_role_status", "role", "status"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    email = db.Column(db.String(255), unique=True, nullable=False)
    full_name = db.Column(db.String(150), nullable=True)
    phone = db.Column(db.String(20), nullable=True)
    password_hash = db.Column(db.String(255), nullable=False)
    role = db.Column(
        db.Enum("donor", "ngo", "admin", name="user_role_enum"),
        nullable=False
    )
    status = db.Column(
        db.Enum("pending", "verified", "rejected", "suspended", name="user_status_enum"),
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
    donor_profile = db.relationship(
        "DonorProfile",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan"
    )
    ngo_profile = db.relationship(
        "NgoProfile",
        back_populates="user",
        uselist=False,
        cascade="all, delete-orphan"
    )
    food_listings = db.relationship(
        "FoodListing",
        back_populates="donor",
        cascade="all, delete-orphan"
    )
    donation_requests = db.relationship(
        "DonationRequest",
        back_populates="ngo",
        cascade="all, delete-orphan"
    )
    confirmed_pickups = db.relationship(
        "PickupRecord",
        back_populates="confirmer",
        foreign_keys="PickupRecord.confirmed_by"
    )
    notifications = db.relationship(
        "Notification",
        back_populates="user",
        cascade="all, delete-orphan"
    )
    audit_logs = db.relationship(
        "AuditLog",
        back_populates="user"
    )

    def to_dict(self):
        """Serialize user model safely omitting sensitive password_hash."""
        return {
            "id": self.id,
            "email": self.email,
            "full_name": self.full_name,
            "phone": self.phone,
            "role": self.role,
            "status": self.status,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<User id={self.id} email='{self.email}' role='{self.role}'>"
