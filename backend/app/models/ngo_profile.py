from datetime import datetime, timezone
from database.db import db

def utc_now():
    return datetime.now(timezone.utc)

class NgoProfile(db.Model):
    __tablename__ = "ngo_profiles"
    __table_args__ = (
        db.Index("idx_ngo_city", "city"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )
    ngo_name = db.Column(db.String(255), nullable=False)
    registration_number = db.Column(db.String(100), nullable=False)
    contact_person = db.Column(db.String(150), nullable=False)
    phone = db.Column(db.String(20), nullable=False)
    operational_address = db.Column(db.Text, nullable=False)
    city = db.Column(db.String(100), nullable=False)
    pincode = db.Column(db.String(20), nullable=False)
    beneficiary_capacity = db.Column(db.Integer, default=0, nullable=True)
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
    user = db.relationship("User", back_populates="ngo_profile")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "ngo_name": self.ngo_name,
            "registration_number": self.registration_number,
            "contact_person": self.contact_person,
            "phone": self.phone,
            "operational_address": self.operational_address,
            "city": self.city,
            "pincode": self.pincode,
            "beneficiary_capacity": self.beneficiary_capacity,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<NgoProfile id={self.id} ngo='{self.ngo_name}'>"
