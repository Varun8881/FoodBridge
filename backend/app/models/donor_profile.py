from datetime import datetime, timezone
from database.db import db

def utc_now():
    return datetime.now(timezone.utc)

class DonorProfile(db.Model):
    __tablename__ = "donor_profiles"
    __table_args__ = (
        db.Index("idx_donor_city", "city"),
    )

    id = db.Column(db.Integer, primary_key=True, autoincrement=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        unique=True,
        nullable=False
    )
    organization_name = db.Column(db.String(255), nullable=False)
    org_type = db.Column(
        db.Enum(
            "restaurant", "hotel", "bakery", "banquet", "caterer",
            "supermarket", "individual", "other",
            name="donor_org_type_enum"
        ),
        nullable=False
    )
    contact_person = db.Column(db.String(150), nullable=False)
    phone = db.Column(db.String(20), nullable=False)
    address = db.Column(db.Text, nullable=False)
    city = db.Column(db.String(100), nullable=False)
    pincode = db.Column(db.String(20), nullable=False)
    fssai_license_no = db.Column(db.String(100), nullable=True)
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
    user = db.relationship("User", back_populates="donor_profile")

    def to_dict(self):
        return {
            "id": self.id,
            "user_id": self.user_id,
            "organization_name": self.organization_name,
            "org_type": self.org_type,
            "contact_person": self.contact_person,
            "phone": self.phone,
            "address": self.address,
            "city": self.city,
            "pincode": self.pincode,
            "fssai_license_no": self.fssai_license_no,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }

    def __repr__(self):
        return f"<DonorProfile id={self.id} org='{self.organization_name}'>"
