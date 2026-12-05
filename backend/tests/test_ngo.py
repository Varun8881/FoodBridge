import uuid
from unittest.mock import patch
import pytest
from app import create_app
from database.db import db, get_test_database_uri, assert_test_database_isolation
from app.models import User, DonorProfile, NgoProfile
from app.utils.auth import generate_access_token_for_user, hash_password


@pytest.fixture(scope="module")
def app_and_client():
    """Create test application and HTTP test client connected strictly to foodbridge_test_db."""
    app = create_app({
        "TESTING": True,
        "SQLALCHEMY_DATABASE_URI": get_test_database_uri()
    })
    assert_test_database_isolation(app)

    with app.app_context():
        with app.test_client() as client:
            yield app, client


def unique_email(prefix="pytest_ngo"):
    return f"{prefix}_{uuid.uuid4().hex[:10]}@testbridge.com"


def create_ngo_user(status="verified", ngo_name="Hope Foundation", capacity=500):
    """Helper to create an isolated NGO user with profile in foodbridge_test_db."""
    email = unique_email("pytest_ngo")
    user = User(
        email=email,
        full_name="Dr. Sarah Connor",
        phone="9876543220",
        password_hash=hash_password("NgoSecurePass123!"),
        role="ngo",
        status=status
    )
    db.session.add(user)
    db.session.flush()

    profile = NgoProfile(
        user_id=user.id,
        ngo_name=ngo_name,
        registration_number="REG-HOPE-2026-KA",
        contact_person="Sarah Connor",
        phone="080-44556677",
        operational_address="12 Hope Street, Indiranagar",
        city="Bengaluru",
        pincode="560038",
        beneficiary_capacity=capacity
    )
    db.session.add(profile)
    db.session.commit()
    token = generate_access_token_for_user(user)
    return user, profile, token


def create_donor_user(status="verified"):
    """Helper to create an isolated donor user in foodbridge_test_db."""
    email = unique_email("pytest_donor")
    user = User(
        email=email,
        full_name="Chef Vikas",
        phone="9876543230",
        password_hash=hash_password("DonorPass123!"),
        role="donor",
        status=status
    )
    db.session.add(user)
    db.session.flush()

    profile = DonorProfile(
        user_id=user.id,
        organization_name="Grand Vikas Bistro",
        org_type="restaurant",
        contact_person="Vikas Khanna",
        phone="080-11223344",
        address="10 Food Plaza",
        city="Bengaluru",
        pincode="560001"
    )
    db.session.add(profile)
    db.session.commit()
    token = generate_access_token_for_user(user)
    return user, profile, token


# 1. Verified NGO can retrieve profile
def test_verified_ngo_can_retrieve_profile(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified", ngo_name="Feed The Hungry", capacity=600)

    res = client.get("/api/ngo/profile", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    p = data["profile"]
    assert p["user_id"] == user.id
    assert p["email"] == user.email
    assert p["full_name"] == "Dr. Sarah Connor"
    assert p["phone"] == "9876543220"
    assert p["role"] == "ngo"
    assert p["status"] == "verified"
    assert p["ngo_name"] == "Feed The Hungry"
    assert p["registration_number"] == "REG-HOPE-2026-KA"
    assert p["contact_person"] == "Sarah Connor"
    assert p["organization_phone"] == "080-44556677"
    assert p["operational_address"] == "12 Hope Street, Indiranagar"
    assert p["city"] == "Bengaluru"
    assert p["pincode"] == "560038"
    assert p["beneficiary_capacity"] == 600
    assert "password_hash" not in str(data)


# 2. Verified NGO can update profile
def test_verified_ngo_can_update_profile(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified")

    update_payload = {
        "full_name": "Dr. Sarah Connor PhD",
        "phone": "9876549999",
        "ngo_name": "Hope International Foundation",
        "registration_number": "REG-HOPE-GLOBAL-2026",
        "contact_person": "Sarah C.",
        "organization_phone": "080-88990011",
        "operational_address": "88 Koramangala 4th Block",
        "city": "Bengaluru",
        "pincode": "560034",
        "beneficiary_capacity": 850
    }

    res = client.put("/api/ngo/profile", json=update_payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    p = data["profile"]
    assert p["full_name"] == "Dr. Sarah Connor PhD"
    assert p["phone"] == "9876549999"
    assert p["ngo_name"] == "Hope International Foundation"
    assert p["registration_number"] == "REG-HOPE-GLOBAL-2026"
    assert p["contact_person"] == "Sarah C."
    assert p["organization_phone"] == "080-88990011"
    assert p["operational_address"] == "88 Koramangala 4th Block"
    assert p["city"] == "Bengaluru"
    assert p["pincode"] == "560034"
    assert p["beneficiary_capacity"] == 850

    # Live DB verification
    db.session.refresh(user)
    db.session.refresh(profile)
    assert user.full_name == "Dr. Sarah Connor PhD"
    assert user.phone == "9876549999"
    assert profile.ngo_name == "Hope International Foundation"
    assert profile.beneficiary_capacity == 850


# 3. Pending NGO cannot access profile management
def test_pending_ngo_cannot_access_profile_management(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="pending")

    # GET blocked with 403
    res_get = client.get("/api/ngo/profile", headers={"Authorization": f"Bearer {token}"})
    assert res_get.status_code == 403
    assert res_get.get_json()["status"] == "error"
    assert res_get.get_json()["account_status"] == "pending"

    # PUT blocked with 403
    res_put = client.put("/api/ngo/profile", json={"ngo_name": "New NGO Name"}, headers={"Authorization": f"Bearer {token}"})
    assert res_put.status_code == 403
    assert res_put.get_json()["status"] == "error"
    assert res_put.get_json()["account_status"] == "pending"


# 4. Suspended NGO cannot access profile management
def test_suspended_ngo_cannot_access_profile_management(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="suspended")

    res_get = client.get("/api/ngo/profile", headers={"Authorization": f"Bearer {token}"})
    assert res_get.status_code == 403
    assert res_get.get_json()["account_status"] == "suspended"

    res_put = client.put("/api/ngo/profile", json={"ngo_name": "Hacked NGO"}, headers={"Authorization": f"Bearer {token}"})
    assert res_put.status_code == 403
    assert res_put.get_json()["account_status"] == "suspended"


# 5. Donor cannot access NGO profile endpoints
def test_donor_cannot_access_ngo_profile_endpoints(app_and_client):
    app, client = app_and_client
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    # GET blocked with 403
    res_get = client.get("/api/ngo/profile", headers={"Authorization": f"Bearer {donor_token}"})
    assert res_get.status_code == 403
    assert "not authorized" in res_get.get_json()["message"]

    # PUT blocked with 403
    res_put = client.put("/api/ngo/profile", json={"ngo_name": "Donor Attempting NGO"}, headers={"Authorization": f"Bearer {donor_token}"})
    assert res_put.status_code == 403
    assert "not authorized" in res_put.get_json()["message"]


# 6. Missing JWT returns 401
def test_missing_jwt_returns_401(app_and_client):
    app, client = app_and_client

    res_get = client.get("/api/ngo/profile")
    assert res_get.status_code == 401

    res_put = client.put("/api/ngo/profile", json={"ngo_name": "No Auth NGO"})
    assert res_put.status_code == 401


# 7. Empty required fields are rejected
def test_empty_required_fields_are_rejected(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified")

    # Empty NGO name
    res1 = client.put("/api/ngo/profile", json={"ngo_name": ""}, headers={"Authorization": f"Bearer {token}"})
    assert res1.status_code == 400
    assert "ngo_name" in res1.get_json()["errors"]

    # Whitespace-only contact person
    res2 = client.put("/api/ngo/profile", json={"contact_person": "   "}, headers={"Authorization": f"Bearer {token}"})
    assert res2.status_code == 400
    assert "contact_person" in res2.get_json()["errors"]

    # Whitespace-only city
    res3 = client.put("/api/ngo/profile", json={"city": "  "}, headers={"Authorization": f"Bearer {token}"})
    assert res3.status_code == 400

    # Empty body
    res4 = client.put("/api/ngo/profile", json={}, headers={"Authorization": f"Bearer {token}"})
    assert res4.status_code == 400
    assert "No valid profile fields provided" in res4.get_json()["message"]


# 8. Invalid beneficiary capacity is rejected
def test_invalid_beneficiary_capacity_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified")

    res = client.put("/api/ngo/profile", json={"beneficiary_capacity": "many_people"}, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "beneficiary_capacity" in data["errors"]


# 9. Negative beneficiary capacity is rejected
def test_negative_beneficiary_capacity_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified")

    # Negative number
    res_neg = client.put("/api/ngo/profile", json={"beneficiary_capacity": -50}, headers={"Authorization": f"Bearer {token}"})
    assert res_neg.status_code == 400
    assert "beneficiary_capacity" in res_neg.get_json()["errors"]

    # Zero (capacity must be a positive integer)
    res_zero = client.put("/api/ngo/profile", json={"beneficiary_capacity": 0}, headers={"Authorization": f"Bearer {token}"})
    assert res_zero.status_code == 400
    assert "beneficiary_capacity" in res_zero.get_json()["errors"]


# 10. NGO cannot change role or status
def test_ngo_cannot_change_role_or_status(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified")

    # Attempt to change role
    res_role = client.put("/api/ngo/profile", json={"role": "admin", "ngo_name": "Updated Org"}, headers={"Authorization": f"Bearer {token}"})
    assert res_role.status_code == 400
    assert "role" in res_role.get_json()["errors"]

    db.session.refresh(user)
    assert user.role == "ngo"

    # Attempt to change status
    res_status = client.put("/api/ngo/profile", json={"status": "suspended", "ngo_name": "Updated Org"}, headers={"Authorization": f"Bearer {token}"})
    assert res_status.status_code == 400
    assert "status" in res_status.get_json()["errors"]

    db.session.refresh(user)
    assert user.status == "verified"


# 11. NGO cannot change email or password
def test_ngo_cannot_change_email_or_password(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified")
    original_email = user.email
    original_password_hash = user.password_hash

    # Attempt to change email
    res_email = client.put("/api/ngo/profile", json={"email": "hacker_ngo@testbridge.com"}, headers={"Authorization": f"Bearer {token}"})
    assert res_email.status_code == 400
    assert "email" in res_email.get_json()["errors"]

    db.session.refresh(user)
    assert user.email == original_email

    # Attempt to change password
    res_pass = client.put("/api/ngo/profile", json={"password": "NewMaliciousPassword123!"}, headers={"Authorization": f"Bearer {token}"})
    assert res_pass.status_code == 400
    assert "password" in res_pass.get_json()["errors"]

    # Attempt to change password_hash
    res_hash = client.put("/api/ngo/profile", json={"password_hash": "fake_hash"}, headers={"Authorization": f"Bearer {token}"})
    assert res_hash.status_code == 400
    assert "password_hash" in res_hash.get_json()["errors"]

    db.session.refresh(user)
    assert user.password_hash == original_password_hash


# 12. Unexpected fields are rejected
def test_unexpected_fields_are_rejected(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified")

    res = client.put(
        "/api/ngo/profile",
        json={"ngo_name": "Updated Name", "arbitrary_unexpected_field": "injected_value"},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "arbitrary_unexpected_field" in data["errors"]


# 13. Database update failure rolls back safely
def test_database_update_failure_rolls_back_safely(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified", ngo_name="Original NGO Name")

    with patch("database.db.db.session.commit", side_effect=Exception("Simulated NGO DB commit error")):
        res = client.put(
            "/api/ngo/profile",
            json={"ngo_name": "Should Roll Back NGO"},
            headers={"Authorization": f"Bearer {token}"}
        )
        assert res.status_code == 500
        data = res.get_json()
        assert data["status"] == "error"
        assert "internal server error" in data["message"].lower()
        # Verify no SQL or exception details leaked
        assert "Simulated NGO DB commit error" not in str(data)

    # Verify database state rolled back
    db.session.rollback()
    db.session.refresh(profile)
    assert profile.ngo_name == "Original NGO Name"


# 14. Password hash is never returned
def test_password_hash_is_never_returned(app_and_client):
    app, client = app_and_client
    user, profile, token = create_ngo_user(status="verified")

    # GET response check
    res_get = client.get("/api/ngo/profile", headers={"Authorization": f"Bearer {token}"})
    assert res_get.status_code == 200
    get_str = str(res_get.get_json())
    assert "password_hash" not in get_str
    assert user.password_hash not in get_str

    # PUT response check
    res_put = client.put("/api/ngo/profile", json={"ngo_name": "No Password Leak NGO"}, headers={"Authorization": f"Bearer {token}"})
    assert res_put.status_code == 200
    put_str = str(res_put.get_json())
    assert "password_hash" not in put_str
    assert user.password_hash not in put_str


# 15. NGO cannot access another NGO's profile
def test_ngo_cannot_access_another_ngos_profile(app_and_client):
    app, client = app_and_client
    user_a, profile_a, token_a = create_ngo_user(status="verified", ngo_name="NGO Alpha", capacity=300)
    user_b, profile_b, token_b = create_ngo_user(status="verified", ngo_name="NGO Beta", capacity=500)

    # NGO A retrieves their profile -> gets NGO Alpha
    res_a = client.get("/api/ngo/profile", headers={"Authorization": f"Bearer {token_a}"})
    assert res_a.status_code == 200
    assert res_a.get_json()["profile"]["ngo_name"] == "NGO Alpha"
    assert res_a.get_json()["profile"]["user_id"] == user_a.id

    # NGO B retrieves their profile -> gets NGO Beta
    res_b = client.get("/api/ngo/profile", headers={"Authorization": f"Bearer {token_b}"})
    assert res_b.status_code == 200
    assert res_b.get_json()["profile"]["ngo_name"] == "NGO Beta"
    assert res_b.get_json()["profile"]["user_id"] == user_b.id

    # NGO A updates their profile -> only NGO Alpha is changed, NGO Beta remains untouched
    client.put("/api/ngo/profile", json={"ngo_name": "NGO Alpha Renamed"}, headers={"Authorization": f"Bearer {token_a}"})

    db.session.refresh(profile_a)
    db.session.refresh(profile_b)
    assert profile_a.ngo_name == "NGO Alpha Renamed"
    assert profile_b.ngo_name == "NGO Beta"
