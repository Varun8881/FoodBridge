import pytest
from sqlalchemy import inspect
from app import create_app
from database.db import db, get_test_database_uri, assert_test_database_isolation
from app.models import (
    User,
    DonorProfile,
    NgoProfile,
    FoodListing,
    DonationRequest,
    PickupRecord,
    Notification,
    AuditLog,
)

EXPECTED_TABLES = {
    "users",
    "donor_profiles",
    "ngo_profiles",
    "food_listings",
    "donation_requests",
    "pickup_records",
    "notifications",
    "audit_logs",
}

@pytest.fixture(scope="module")
def app_instance():
    """Create application instance for model tests using isolated test database."""
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": get_test_database_uri()
    })
    assert_test_database_isolation(app)
    with app.app_context():
        yield app

def test_models_import():
    """Verify that all eight models import cleanly and inherit from db.Model."""
    models = [
        User,
        DonorProfile,
        NgoProfile,
        FoodListing,
        DonationRequest,
        PickupRecord,
        Notification,
        AuditLog,
    ]
    for model in models:
        assert issubclass(model, db.Model), f"{model.__name__} must be a subclass of db.Model"

def test_metadata_contains_all_tables(app_instance):
    """Verify SQLAlchemy metadata contains all eight expected tables."""
    metadata_tables = set(db.metadata.tables.keys())
    assert EXPECTED_TABLES.issubset(metadata_tables), (
        f"Missing tables in metadata: {EXPECTED_TABLES - metadata_tables}"
    )

def test_model_columns_match_mysql_schema(app_instance):
    """Verify each model's columns match the actual MySQL database columns exactly."""
    inspector = inspect(db.engine)
    
    model_map = {
        "users": User,
        "donor_profiles": DonorProfile,
        "ngo_profiles": NgoProfile,
        "food_listings": FoodListing,
        "donation_requests": DonationRequest,
        "pickup_records": PickupRecord,
        "notifications": Notification,
        "audit_logs": AuditLog,
    }

    for table_name, model in model_map.items():
        actual_cols = {col["name"] for col in inspector.get_columns(table_name)}
        model_cols = set(model.__table__.columns.keys())
        assert model_cols == actual_cols, (
            f"Column mismatch in '{table_name}':\n"
            f"Missing in model: {actual_cols - model_cols}\n"
            f"Extra in model: {model_cols - actual_cols}"
        )

def test_foreign_key_relationships_configuration():
    """Verify model foreign keys and relationship definitions are properly configured."""
    # User relationships
    assert hasattr(User, "donor_profile")
    assert hasattr(User, "ngo_profile")
    assert hasattr(User, "food_listings")
    assert hasattr(User, "donation_requests")
    assert hasattr(User, "confirmed_pickups")
    assert hasattr(User, "notifications")
    assert hasattr(User, "audit_logs")

    # DonorProfile foreign key & relationship
    assert "users.id" in [fk.target_fullname for fk in DonorProfile.__table__.foreign_keys]
    assert hasattr(DonorProfile, "user")

    # NgoProfile foreign key & relationship
    assert "users.id" in [fk.target_fullname for fk in NgoProfile.__table__.foreign_keys]
    assert hasattr(NgoProfile, "user")

    # FoodListing foreign key & relationship
    assert "users.id" in [fk.target_fullname for fk in FoodListing.__table__.foreign_keys]
    assert hasattr(FoodListing, "donor")
    assert hasattr(FoodListing, "donation_requests")

    # DonationRequest foreign keys & relationship
    dr_fks = [fk.target_fullname for fk in DonationRequest.__table__.foreign_keys]
    assert "food_listings.id" in dr_fks
    assert "users.id" in dr_fks
    assert hasattr(DonationRequest, "food_listing")
    assert hasattr(DonationRequest, "ngo")
    assert hasattr(DonationRequest, "pickup_record")

    # PickupRecord foreign keys & relationship
    pr_fks = [fk.target_fullname for fk in PickupRecord.__table__.foreign_keys]
    assert "donation_requests.id" in pr_fks
    assert "users.id" in pr_fks
    assert hasattr(PickupRecord, "request")
    assert hasattr(PickupRecord, "confirmer")

    # Notification & AuditLog foreign keys & relationship
    assert "users.id" in [fk.target_fullname for fk in Notification.__table__.foreign_keys]
    assert hasattr(Notification, "user")
    assert "users.id" in [fk.target_fullname for fk in AuditLog.__table__.foreign_keys]
    assert hasattr(AuditLog, "user")

def test_sqlalchemy_query_database(app_instance):
    """Verify that SQLAlchemy can execute read-only queries against the live MySQL database."""
    users = db.session.execute(db.select(User)).scalars().all()
    assert isinstance(users, list)
    assert len(users) == 2

    # Verify safe serialization (no password_hash exposed)
    for u in users:
        u_dict = u.to_dict()
        assert "password_hash" not in u_dict
        assert "email" in u_dict
        assert "id" in u_dict

    donor_profiles = db.session.execute(db.select(DonorProfile)).scalars().all()
    assert len(donor_profiles) == 1
    d_dict = donor_profiles[0].to_dict()
    assert "organization_name" in d_dict
    assert "org_type" in d_dict

    ngo_profiles = db.session.execute(db.select(NgoProfile)).scalars().all()
    assert len(ngo_profiles) == 1
    n_dict = ngo_profiles[0].to_dict()
    assert "ngo_name" in n_dict
    assert "registration_number" in n_dict

    # Check safe serialization on PickupRecord model
    test_pr = PickupRecord(
        request_id=1,
        pickup_otp_hash="secret_hash_value",
        otp_expires_at=None
    )
    pr_dict = test_pr.to_dict()
    assert "pickup_otp_hash" not in pr_dict

def test_existing_records_remain_unchanged(app_instance):
    """Verify exact count of records to guarantee zero database mutations occurred."""
    assert db.session.scalar(db.select(db.func.count(User.id))) == 2
    assert db.session.scalar(db.select(db.func.count(DonorProfile.id))) == 1
    assert db.session.scalar(db.select(db.func.count(NgoProfile.id))) == 1
    assert db.session.scalar(db.select(db.func.count(FoodListing.id))) == 0
    assert db.session.scalar(db.select(db.func.count(DonationRequest.id))) == 0
    assert db.session.scalar(db.select(db.func.count(PickupRecord.id))) == 0
    assert db.session.scalar(db.select(db.func.count(Notification.id))) == 0
    assert db.session.scalar(db.select(db.func.count(AuditLog.id))) == 0
