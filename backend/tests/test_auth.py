import uuid
from datetime import timedelta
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
    # Safety assertion: verify tests are isolated from primary database
    assert_test_database_isolation(app)

    with app.app_context():
        with app.test_client() as client:
            yield app, client


def unique_email(prefix="pytest"):
    return f"{prefix}_{uuid.uuid4().hex[:10]}@testbridge.com"


# 1. Successful donor registration
def test_successful_donor_registration(app_and_client):
    app, client = app_and_client
    email = unique_email("pytest_donor")
    payload = {
        "email": email,
        "password": "Password123!",
        "full_name": "Test Donor Contact",
        "phone": "9876543210",
        "organization_name": "Green Earth Bakery",
        "org_type": "bakery",
        "contact_person": "Jane Doe",
        "address": "45 Market Street",
        "city": "Bengaluru",
        "pincode": "560001",
        "fssai_license_no": "FSSAI1234567890"
    }

    res = client.post("/api/auth/register/donor", json=payload)
    assert res.status_code == 201
    data = res.get_json()
    assert data["status"] == "success"
    assert "access_token" in data
    assert data["user"]["email"] == email
    assert data["user"]["role"] == "donor"
    assert data["user"]["status"] == "pending"
    assert "password_hash" not in data["user"]
    assert data["profile"]["organization_name"] == "Green Earth Bakery"
    assert data["profile"]["org_type"] == "bakery"


# 2. Successful NGO registration
def test_successful_ngo_registration(app_and_client):
    app, client = app_and_client
    email = unique_email("pytest_ngo")
    payload = {
        "email": email,
        "password": "SecurePassword999!",
        "full_name": "Helping Hands Director",
        "phone": "9876543211",
        "ngo_name": "Helping Hands Trust",
        "registration_number": "REG-2026-KA-9901",
        "contact_person": "Robert Smith",
        "operational_address": "12 Charity Lane",
        "city": "Bengaluru",
        "pincode": "560002",
        "beneficiary_capacity": 500
    }

    res = client.post("/api/auth/register/ngo", json=payload)
    assert res.status_code == 201
    data = res.get_json()
    assert data["status"] == "success"
    assert "access_token" in data
    assert data["user"]["email"] == email
    assert data["user"]["role"] == "ngo"
    assert data["user"]["status"] == "pending"
    assert "password_hash" not in data["user"]
    assert data["profile"]["ngo_name"] == "Helping Hands Trust"
    assert data["profile"]["beneficiary_capacity"] == 500


# 3. Duplicate email rejection
def test_duplicate_email_rejection(app_and_client):
    app, client = app_and_client
    email = unique_email("pytest_dup")
    payload = {
        "email": email,
        "password": "Password123!",
        "phone": "9876543210",
        "organization_name": "Org 1",
        "org_type": "hotel",
        "contact_person": "Alice",
        "address": "Address 1",
        "city": "Bengaluru",
        "pincode": "560001"
    }

    res1 = client.post("/api/auth/register/donor", json=payload)
    assert res1.status_code == 201

    res2 = client.post("/api/auth/register/donor", json=payload)
    assert res2.status_code == 409
    data2 = res2.get_json()
    assert data2["status"] == "error"
    assert "already exists" in data2["message"]


# 4. Public admin registration rejection
def test_public_admin_registration_rejection(app_and_client):
    app, client = app_and_client
    email = unique_email("pytest_admin")
    payload = {
        "email": email,
        "password": "Password123!",
        "phone": "9876543210",
        "organization_name": "Fake Admin Org",
        "org_type": "other",
        "contact_person": "Attacker",
        "address": "Secret St",
        "city": "Delhi",
        "pincode": "110001",
        "role": "admin"
    }

    res = client.post("/api/auth/register/donor", json=payload)
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "admin" in str(data)


# 5. Missing required fields
def test_missing_required_fields(app_and_client):
    app, client = app_and_client
    payload = {
        "email": unique_email("pytest_incomplete"),
    }

    res = client.post("/api/auth/register/donor", json=payload)
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "Validation failed" in data["message"]
    assert "password" in data["errors"]
    assert "organization_name" in data["errors"]


# 6. Successful login
def test_successful_login(app_and_client):
    app, client = app_and_client
    email = unique_email("pytest_login")
    password = "MySecretPassword123"

    reg_payload = {
        "email": email,
        "password": password,
        "phone": "9876543210",
        "organization_name": "Tasty Bites Caterer",
        "org_type": "caterer",
        "contact_person": "Chef Gordon",
        "address": "Food Street 1",
        "city": "Mumbai",
        "pincode": "400001"
    }
    client.post("/api/auth/register/donor", json=reg_payload)

    login_payload = {
        "email": email,
        "password": password
    }
    res = client.post("/api/auth/login", json=login_payload)
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    assert "access_token" in data
    assert data["user"]["email"] == email
    assert "password_hash" not in data["user"]


# 7. Incorrect password
def test_incorrect_password(app_and_client):
    app, client = app_and_client
    email = unique_email("pytest_wrongpass")
    password = "CorrectPassword123"

    reg_payload = {
        "email": email,
        "password": password,
        "phone": "9876543210",
        "organization_name": "Hotel Sunshine",
        "org_type": "hotel",
        "contact_person": "Manager",
        "address": "Marine Drive",
        "city": "Mumbai",
        "pincode": "400002"
    }
    client.post("/api/auth/register/donor", json=reg_payload)

    res = client.post("/api/auth/login", json={"email": email, "password": "WrongPassword"})
    assert res.status_code == 401
    data = res.get_json()
    assert data["status"] == "error"
    assert "Invalid email or password" in data["message"]


# 8. Invalid email
def test_invalid_email(app_and_client):
    app, client = app_and_client
    res1 = client.post("/api/auth/login", json={"email": "nonexistent@notfound.com", "password": "AnyPassword"})
    assert res1.status_code == 401
    assert "Invalid email or password" in res1.get_json()["message"]

    res2 = client.post("/api/auth/login", json={"email": "not-an-email", "password": "AnyPassword"})
    assert res2.status_code == 400
    assert "Validation failed" in res2.get_json()["message"]


# 9. Access /me with valid token
def test_access_me_with_valid_token(app_and_client):
    app, client = app_and_client
    email = unique_email("pytest_me")
    reg_payload = {
        "email": email,
        "password": "Password123!",
        "phone": "9876543210",
        "ngo_name": "Care Food Foundation",
        "registration_number": "NGO-2026-KA-1111",
        "contact_person": "Anita Roy",
        "operational_address": "Hope Street",
        "city": "Chennai",
        "pincode": "600001",
        "beneficiary_capacity": 300
    }
    reg_res = client.post("/api/auth/register/ngo", json=reg_payload)
    token = reg_res.get_json()["access_token"]

    res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    assert data["user"]["email"] == email
    assert data["profile"]["ngo_name"] == "Care Food Foundation"


# 10. Access /me without token
def test_access_me_without_token(app_and_client):
    app, client = app_and_client
    res = client.get("/api/auth/me")
    assert res.status_code == 401
    data = res.get_json()
    assert data["status"] == "error"
    assert "Authorization header missing" in data["message"]


# 11. Invalid JWT
def test_invalid_jwt(app_and_client):
    app, client = app_and_client
    res = client.get("/api/auth/me", headers={"Authorization": "Bearer malformed.invalid.jwt"})
    assert res.status_code == 401
    data = res.get_json()
    assert data["status"] == "error"
    assert "Signature verification failed" in data["message"]


# 12. Expired JWT
def test_expired_jwt(app_and_client):
    app, client = app_and_client
    test_user = User(
        email=unique_email("pytest_expired"),
        password_hash=hash_password("DummyPassword123"),
        role="donor",
        status="verified"
    )
    db.session.add(test_user)
    db.session.commit()

    expired_token = generate_access_token_for_user(test_user, expires_delta=timedelta(seconds=-60))

    res = client.get("/api/auth/me", headers={"Authorization": f"Bearer {expired_token}"})
    assert res.status_code == 401
    data = res.get_json()
    assert data["status"] == "error"
    assert "token has expired" in data["message"].lower()


# 13. Pending user blocked from verified-only routes
def test_pending_user_blocked_from_verified_only_routes(app_and_client):
    app, client = app_and_client
    pending_user = User(
        email=unique_email("pytest_pending"),
        password_hash=hash_password("Password123"),
        role="donor",
        status="pending"
    )
    db.session.add(pending_user)
    db.session.commit()

    token = generate_access_token_for_user(pending_user)

    res = client.get("/api/auth/test/verified-only", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403
    data = res.get_json()
    assert data["status"] == "error"
    assert data["account_status"] == "pending"
    assert "pending verification" in data["message"].lower()


# 14. Wrong role blocked from protected routes
def test_wrong_role_blocked_from_protected_routes(app_and_client):
    app, client = app_and_client
    donor_user = User(
        email=unique_email("pytest_donor_role"),
        password_hash=hash_password("Password123"),
        role="donor",
        status="verified"
    )
    db.session.add(donor_user)
    db.session.commit()

    donor_token = generate_access_token_for_user(donor_user)

    # Donor attempting to access NGO-only route
    res = client.get("/api/auth/test/ngo-only", headers={"Authorization": f"Bearer {donor_token}"})
    assert res.status_code == 403
    data = res.get_json()
    assert data["status"] == "error"
    assert "not authorized" in data["message"]

    # Donor accessing donor-only route succeeds
    res_ok = client.get("/api/auth/test/donor-only", headers={"Authorization": f"Bearer {donor_token}"})
    assert res_ok.status_code == 200


# 15. Suspended user blocked from verified-only routes
def test_suspended_user_blocked_from_verified_only_routes(app_and_client):
    app, client = app_and_client
    suspended_user = User(
        email=unique_email("pytest_suspended"),
        password_hash=hash_password("Password123"),
        role="donor",
        status="suspended"
    )
    db.session.add(suspended_user)
    db.session.commit()

    token = generate_access_token_for_user(suspended_user)

    res = client.get("/api/auth/test/verified-only", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403
    data = res.get_json()
    assert data["status"] == "error"
    assert data["account_status"] == "suspended"
    assert "suspended" in data["message"].lower()


# ==============================================================================
# Extended Security Tests (Phase 3 Hardening)
# ==============================================================================

# 16. Stale JWT after account suspension (SEC-01 Live Check)
def test_token_rejected_after_user_suspended_in_live_db(app_and_client):
    app, client = app_and_client
    user = User(
        email=unique_email("pytest_live_suspend"),
        password_hash=hash_password("Password123!"),
        role="donor",
        status="verified"
    )
    db.session.add(user)
    db.session.commit()

    # User obtains token while verified (token claims say status='verified')
    token = generate_access_token_for_user(user)

    # Confirms initial access is granted
    res_initial = client.get("/api/auth/test/verified-only", headers={"Authorization": f"Bearer {token}"})
    assert res_initial.status_code == 200

    # Admin suspends user in database
    user.status = "suspended"
    db.session.commit()

    # Request using previous token must immediately fail against live DB check
    res_blocked = client.get("/api/auth/test/verified-only", headers={"Authorization": f"Bearer {token}"})
    assert res_blocked.status_code == 403
    data = res_blocked.get_json()
    assert data["status"] == "error"
    assert data["account_status"] == "suspended"


# 17. Stale JWT after account rejection (SEC-01 Live Check)
def test_token_rejected_after_user_rejected_in_live_db(app_and_client):
    app, client = app_and_client
    user = User(
        email=unique_email("pytest_live_reject"),
        password_hash=hash_password("Password123!"),
        role="ngo",
        status="verified"
    )
    db.session.add(user)
    db.session.commit()

    token = generate_access_token_for_user(user)

    # Admin rejects user account in live DB
    user.status = "rejected"
    db.session.commit()

    res = client.get("/api/auth/test/verified-only", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403
    data = res.get_json()
    assert data["status"] == "error"
    assert data["account_status"] == "rejected"


# 18. Stale JWT after role changed in live DB (SEC-01 Live Check)
def test_token_rejected_after_role_changed_in_live_db(app_and_client):
    app, client = app_and_client
    user = User(
        email=unique_email("pytest_live_role"),
        password_hash=hash_password("Password123!"),
        role="donor",
        status="verified"
    )
    db.session.add(user)
    db.session.commit()

    token = generate_access_token_for_user(user)

    # User initially accesses donor-only endpoint
    res_ok = client.get("/api/auth/test/donor-only", headers={"Authorization": f"Bearer {token}"})
    assert res_ok.status_code == 200

    # User role is changed in database to 'ngo'
    user.role = "ngo"
    db.session.commit()

    # Old token with 'donor' claim must be denied access to donor-only endpoint
    res_denied = client.get("/api/auth/test/donor-only", headers={"Authorization": f"Bearer {token}"})
    assert res_denied.status_code == 403
    assert "not authorized" in res_denied.get_json()["message"]


# 19. Registration transaction rollback on profile error (SEC-02)
def test_registration_transaction_rollback_on_profile_error(app_and_client):
    app, client = app_and_client
    email = unique_email("pytest_rollback")
    payload = {
        "email": email,
        "password": "Password123!",
        "phone": "9876543210",
        "organization_name": "Rollback Test Bakery",
        "org_type": "bakery",
        "contact_person": "Chef Baker",
        "address": "Baker St",
        "city": "Bengaluru",
        "pincode": "560001"
    }

    # Simulate database error during profile creation
    with patch("app.routes.auth.DonorProfile", side_effect=Exception("Simulated profile creation failure")):
        res = client.post("/api/auth/register/donor", json=payload)
        assert res.status_code == 500
        data = res.get_json()
        assert data["status"] == "error"
        assert "internal server error" in data["message"].lower()
        # Verify no database/SQL exception details are leaked to client (SEC-02)
        assert "details" not in data
        assert "Simulated profile creation failure" not in data["message"]

        # Verify that User record was rolled back atomically and not left in database
        user = db.session.scalar(db.select(User).where(User.email == email))
        assert user is None


# 20. Case-insensitive email login
def test_case_insensitive_email_login(app_and_client):
    app, client = app_and_client
    base_name = f"pytest_case_{uuid.uuid4().hex[:8]}"
    lowercase_email = f"{base_name}@testbridge.com"
    uppercase_email = f"{base_name.upper()}@TESTBRIDGE.COM"
    mixedcase_email = f"{base_name.capitalize()}@TestBridge.com"
    password = "CaseSensitivePass123!"

    reg_payload = {
        "email": lowercase_email,
        "password": password,
        "phone": "9876543210",
        "organization_name": "Case Test Org",
        "org_type": "restaurant",
        "contact_person": "Case Contact",
        "address": "Case Ave",
        "city": "Bengaluru",
        "pincode": "560001"
    }
    client.post("/api/auth/register/donor", json=reg_payload)

    # Login with UPPERCASE email
    res_upper = client.post("/api/auth/login", json={"email": uppercase_email, "password": password})
    assert res_upper.status_code == 200
    assert res_upper.get_json()["status"] == "success"

    # Login with MixedCase email
    res_mixed = client.post("/api/auth/login", json={"email": mixedcase_email, "password": password})
    assert res_mixed.status_code == 200
    assert res_mixed.get_json()["status"] == "success"


# 21. Malformed JSON handling
def test_malformed_json_handling(app_and_client):
    app, client = app_and_client
    malformed_json = "{'bad_json': missing_quotes, }"

    endpoints = [
        "/api/auth/register/donor",
        "/api/auth/register/ngo",
        "/api/auth/login"
    ]

    for ep in endpoints:
        res = client.post(ep, data=malformed_json, headers={"Content-Type": "application/json"})
        assert res.status_code == 400
        data = res.get_json()
        assert data["status"] == "error"
        assert "valid JSON" in data["message"]


# 22. Registration errors never expose internal exception details (SEC-02)
def test_registration_errors_do_not_expose_sql_details(app_and_client):
    app, client = app_and_client
    email = unique_email("pytest_sql_leak")
    payload = {
        "email": email,
        "password": "Password123!",
        "phone": "9876543210",
        "ngo_name": "Test NGO",
        "registration_number": "REG-12345",
        "contact_person": "Leader",
        "operational_address": "Street",
        "city": "Bengaluru",
        "pincode": "560001"
    }

    # Simulate database driver exception
    with patch("app.routes.auth.NgoProfile", side_effect=Exception("OperationalError: (1054, Unknown column in field list)")):
        res = client.post("/api/auth/register/ngo", json=payload)
        assert res.status_code == 500
        data = res.get_json()
        assert "details" not in data
        assert "1054" not in str(data)
        assert "Unknown column" not in str(data)
        assert data["message"] == "Registration failed due to an internal server error. Please try again later."


# 23. Missing JWT secret fails safely in production (SEC-03)
def test_missing_jwt_secret_fails_safely_in_production():
    with patch.dict("os.environ", {"FLASK_ENV": "production", "JWT_SECRET_KEY": ""}, clear=False):
        with pytest.raises(RuntimeError) as exc_info:
            create_app({"FLASK_ENV": "production", "JWT_SECRET_KEY": None})
        assert "JWT_SECRET_KEY" in str(exc_info.value)
        assert "production" in str(exc_info.value)
