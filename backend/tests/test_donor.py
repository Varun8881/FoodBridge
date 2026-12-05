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
    # Enforce database isolation
    assert_test_database_isolation(app)

    with app.app_context():
        with app.test_client() as client:
            yield app, client


def unique_email(prefix="pytest_donor"):
    return f"{prefix}_{uuid.uuid4().hex[:10]}@testbridge.com"


def create_donor_user(status="verified", org_type="restaurant", org_name="Spice Garden"):
    """Helper to create an isolated donor user with profile in foodbridge_test_db."""
    email = unique_email("pytest_donor")
    user = User(
        email=email,
        full_name="Chef Ramesh",
        phone="9876543210",
        password_hash=hash_password("DonorPassword123!"),
        role="donor",
        status=status
    )
    db.session.add(user)
    db.session.flush()

    profile = DonorProfile(
        user_id=user.id,
        organization_name=org_name,
        org_type=org_type,
        contact_person="Ramesh Kumar",
        phone="080-22334455",
        address="100 MG Road",
        city="Bengaluru",
        pincode="560001",
        fssai_license_no="FSSAI12345678901234"
    )
    db.session.add(profile)
    db.session.commit()
    return user, profile


def create_ngo_user(status="verified"):
    """Helper to create an isolated NGO user with profile in foodbridge_test_db."""
    email = unique_email("pytest_ngo")
    user = User(
        email=email,
        full_name="Dr. Anita Desai",
        phone="9876543211",
        password_hash=hash_password("NgoPassword123!"),
        role="ngo",
        status=status
    )
    db.session.add(user)
    db.session.flush()

    profile = NgoProfile(
        user_id=user.id,
        ngo_name="Care and Feed Trust",
        registration_number="REG-TRUST-2026",
        contact_person="Dr. Anita Desai",
        phone="080-99887766",
        operational_address="50 Shelter Lane",
        city="Bengaluru",
        pincode="560002",
        beneficiary_capacity=350
    )
    db.session.add(profile)
    db.session.commit()
    return user, profile


# 1. Verified donor can retrieve their profile
def test_verified_donor_can_retrieve_profile(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified")
    token = generate_access_token_for_user(user)

    res = client.get("/api/donor/profile", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    profile_data = data["profile"]
    assert profile_data["user_id"] == user.id
    assert profile_data["email"] == user.email
    assert profile_data["full_name"] == "Chef Ramesh"
    assert profile_data["phone"] == "9876543210"
    assert profile_data["role"] == "donor"
    assert profile_data["status"] == "verified"
    assert profile_data["organization_name"] == "Spice Garden"
    assert profile_data["org_type"] == "restaurant"
    assert profile_data["contact_person"] == "Ramesh Kumar"
    assert profile_data["organization_phone"] == "080-22334455"
    assert profile_data["address"] == "100 MG Road"
    assert profile_data["city"] == "Bengaluru"
    assert profile_data["pincode"] == "560001"
    assert profile_data["fssai_license_no"] == "FSSAI12345678901234"


# 2. Verified donor can update their profile
def test_verified_donor_can_update_profile(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified")
    token = generate_access_token_for_user(user)

    update_payload = {
        "full_name": "Executive Chef Ramesh V",
        "phone": "9876549999",
        "organization_name": "Spice Garden Grand",
        "org_type": "hotel",
        "contact_person": "Ramesh V Kumar",
        "organization_phone": "080-88776655",
        "address": "250 Brigade Road",
        "city": "Bengaluru",
        "pincode": "560025",
        "fssai_license_no": "FSSAI999988887777"
    }

    res = client.put("/api/donor/profile", json=update_payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    p = data["profile"]
    assert p["full_name"] == "Executive Chef Ramesh V"
    assert p["phone"] == "9876549999"
    assert p["organization_name"] == "Spice Garden Grand"
    assert p["org_type"] == "hotel"
    assert p["contact_person"] == "Ramesh V Kumar"
    assert p["organization_phone"] == "080-88776655"
    assert p["address"] == "250 Brigade Road"
    assert p["pincode"] == "560025"
    assert p["fssai_license_no"] == "FSSAI999988887777"

    # Verify live database state
    db.session.refresh(user)
    db.session.refresh(profile)
    assert user.full_name == "Executive Chef Ramesh V"
    assert user.phone == "9876549999"
    assert profile.organization_name == "Spice Garden Grand"
    assert profile.org_type == "hotel"
    assert profile.address == "250 Brigade Road"


# 3. Pending donor cannot access profile management
def test_pending_donor_cannot_access_profile_management(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="pending")
    token = generate_access_token_for_user(user)

    # GET must be blocked with 403
    res_get = client.get("/api/donor/profile", headers={"Authorization": f"Bearer {token}"})
    assert res_get.status_code == 403
    assert res_get.get_json()["status"] == "error"
    assert res_get.get_json()["account_status"] == "pending"

    # PUT must be blocked with 403
    res_put = client.put("/api/donor/profile", json={"organization_name": "New Org"}, headers={"Authorization": f"Bearer {token}"})
    assert res_put.status_code == 403
    assert res_put.get_json()["status"] == "error"
    assert res_put.get_json()["account_status"] == "pending"


# 4. Suspended donor cannot access profile management
def test_suspended_donor_cannot_access_profile_management(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="suspended")
    token = generate_access_token_for_user(user)

    res_get = client.get("/api/donor/profile", headers={"Authorization": f"Bearer {token}"})
    assert res_get.status_code == 403
    assert res_get.get_json()["account_status"] == "suspended"

    res_put = client.put("/api/donor/profile", json={"organization_name": "Hacked Org"}, headers={"Authorization": f"Bearer {token}"})
    assert res_put.status_code == 403
    assert res_put.get_json()["account_status"] == "suspended"


# 5. NGO cannot access donor profile endpoints
def test_ngo_cannot_access_donor_profile_endpoints(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile = create_ngo_user(status="verified")
    token = generate_access_token_for_user(ngo_user)

    # GET blocked with 403
    res_get = client.get("/api/donor/profile", headers={"Authorization": f"Bearer {token}"})
    assert res_get.status_code == 403
    assert "not authorized" in res_get.get_json()["message"]

    # PUT blocked with 403
    res_put = client.put("/api/donor/profile", json={"organization_name": "NGO Org"}, headers={"Authorization": f"Bearer {token}"})
    assert res_put.status_code == 403
    assert "not authorized" in res_put.get_json()["message"]


# 6. Missing JWT returns 401
def test_missing_jwt_returns_401(app_and_client):
    app, client = app_and_client

    res_get = client.get("/api/donor/profile")
    assert res_get.status_code == 401
    assert "Authorization header missing" in res_get.get_json()["message"]

    res_put = client.put("/api/donor/profile", json={"organization_name": "No Auth"})
    assert res_put.status_code == 401
    assert "Authorization header missing" in res_put.get_json()["message"]


# 7. Invalid organization type is rejected
def test_invalid_organization_type_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified")
    token = generate_access_token_for_user(user)

    res = client.put(
        "/api/donor/profile",
        json={"org_type": "space_station"},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "Invalid organization type" in str(data)


# 8. Empty required fields are rejected
def test_empty_required_fields_are_rejected(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified")
    token = generate_access_token_for_user(user)

    # Empty organization name
    res1 = client.put(
        "/api/donor/profile",
        json={"organization_name": ""},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res1.status_code == 400
    assert "cannot be empty" in str(res1.get_json()) or "between 2 and 255" in str(res1.get_json())

    # Whitespace-only contact person
    res2 = client.put(
        "/api/donor/profile",
        json={"contact_person": "    "},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res2.status_code == 400
    assert "cannot be empty" in str(res2.get_json())

    # Whitespace-only city
    res3 = client.put(
        "/api/donor/profile",
        json={"city": "   "},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res3.status_code == 400

    # Empty body
    res4 = client.put(
        "/api/donor/profile",
        json={},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res4.status_code == 400
    assert "No valid profile fields provided" in res4.get_json()["message"]


# 9. Submitting role is rejected and database value remains unchanged
def test_submitting_role_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified")
    token = generate_access_token_for_user(user)

    exploit_payload = {
        "organization_name": "Updated Org Name",
        "role": "admin"
    }

    res = client.put(
        "/api/donor/profile",
        json=exploit_payload,
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "role" in data["errors"]

    # Live DB verification: role remains unchanged
    db.session.refresh(user)
    assert user.role == "donor"


# 10. Submitting status is rejected and database value remains unchanged
def test_submitting_status_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified")
    token = generate_access_token_for_user(user)

    exploit_payload = {
        "organization_name": "Updated Org Name",
        "status": "suspended"
    }

    res = client.put(
        "/api/donor/profile",
        json=exploit_payload,
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "status" in data["errors"]

    # Live DB verification: status remains unchanged
    db.session.refresh(user)
    assert user.status == "verified"


# 11. Submitting email is rejected and database value remains unchanged
def test_submitting_email_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified")
    original_email = user.email
    token = generate_access_token_for_user(user)

    exploit_payload = {
        "organization_name": "Updated Org Name",
        "email": "hacker@testbridge.com"
    }

    res = client.put(
        "/api/donor/profile",
        json=exploit_payload,
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "email" in data["errors"]

    # Live DB verification: email remains unchanged
    db.session.refresh(user)
    assert user.email == original_email


# 12. Submitting password_hash is rejected and database value remains unchanged
def test_submitting_password_hash_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified")
    original_password_hash = user.password_hash
    token = generate_access_token_for_user(user)

    exploit_payload = {
        "organization_name": "Updated Org Name",
        "password_hash": "malicious_fake_hash"
    }

    res = client.put(
        "/api/donor/profile",
        json=exploit_payload,
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "password_hash" in data["errors"]

    # Live DB verification: password_hash remains unchanged
    db.session.refresh(user)
    assert user.password_hash == original_password_hash


# 13. Database update failure rolls back safely
def test_database_update_failure_rolls_back_safely(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified", org_name="Original Name")
    token = generate_access_token_for_user(user)

    with patch("database.db.db.session.commit", side_effect=Exception("Simulated DB commit error")):
        res = client.put(
            "/api/donor/profile",
            json={"organization_name": "Should Roll Back"},
            headers={"Authorization": f"Bearer {token}"}
        )
        assert res.status_code == 500
        data = res.get_json()
        assert data["status"] == "error"
        assert "internal server error" in data["message"].lower()
        # Verify no SQL exception leaks
        assert "Simulated DB commit error" not in str(data)

    # Verify database state rolled back
    db.session.rollback()
    db.session.refresh(profile)
    assert profile.organization_name == "Original Name"


# 14. Password hash is never returned
def test_password_hash_is_never_returned(app_and_client):
    app, client = app_and_client
    user, profile = create_donor_user(status="verified")
    token = generate_access_token_for_user(user)

    # Check GET
    res_get = client.get("/api/donor/profile", headers={"Authorization": f"Bearer {token}"})
    assert res_get.status_code == 200
    get_json_str = str(res_get.get_json())
    assert "password_hash" not in get_json_str
    assert user.password_hash not in get_json_str

    # Check PUT
    res_put = client.put(
        "/api/donor/profile",
        json={"organization_name": "Check No Pass Hash"},
        headers={"Authorization": f"Bearer {token}"}
    )
    assert res_put.status_code == 200
    put_json_str = str(res_put.get_json())
    assert "password_hash" not in put_json_str
    assert user.password_hash not in put_json_str
