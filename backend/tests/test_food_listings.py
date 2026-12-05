import uuid
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from unittest.mock import patch
import pytest
from app import create_app
from database.db import db, get_test_database_uri, assert_test_database_isolation
from app.models import User, DonorProfile, NgoProfile, FoodListing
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


def unique_email(prefix="pytest_donor"):
    return f"{prefix}_{uuid.uuid4().hex[:10]}@testbridge.com"


def create_donor(status="verified", org_name="Annapoorna Kitchen"):
    """Helper to create an isolated donor in foodbridge_test_db."""
    email = unique_email("pytest_donor")
    user = User(
        email=email,
        full_name="Chef Suresh",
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
        org_type="restaurant",
        contact_person="Suresh Sharma",
        phone="080-22114455",
        address="42 Commercial Street",
        city="Bengaluru",
        pincode="560001",
        fssai_license_no="FSSAI11223344556677"
    )
    db.session.add(profile)
    db.session.commit()
    token = generate_access_token_for_user(user)
    return user, profile, token


def create_ngo(status="verified"):
    """Helper to create an isolated NGO in foodbridge_test_db."""
    email = unique_email("pytest_ngo")
    user = User(
        email=email,
        full_name="Dr. Alok Verma",
        phone="9876543212",
        password_hash=hash_password("NgoPassword123!"),
        role="ngo",
        status=status
    )
    db.session.add(user)
    db.session.flush()

    profile = NgoProfile(
        user_id=user.id,
        ngo_name="Food Relief Trust",
        registration_number="RELIEF-KA-2026",
        contact_person="Dr. Alok Verma",
        phone="080-99887711",
        operational_address="10 Peace Road",
        city="Bengaluru",
        pincode="560002",
        beneficiary_capacity=400
    )
    db.session.add(profile)
    db.session.commit()
    token = generate_access_token_for_user(user)
    return user, profile, token


def make_valid_listing_payload():
    """Returns valid ISO-formatted payload for creating a food listing."""
    now = datetime.now(timezone.utc)
    return {
        "title": "Fresh Vegetable Biryani & Raita",
        "category": "cooked_meals",
        "total_quantity": 40,
        "unit": "meals",
        "prepared_at": (now - timedelta(hours=1)).isoformat(),
        "expiry_time": (now + timedelta(hours=8)).isoformat(),
        "pickup_deadline": (now + timedelta(hours=5)).isoformat(),
        "pickup_address": "42 Commercial Street, Tasker Town, Bengaluru",
        "storage_handling_instructions": "Store hot above 65C. Consume within 6 hours.",
        "image_url": "https://example.com/images/biryani.jpg"
    }


# 1. Verified donor can create a listing
def test_verified_donor_can_create_listing(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")
    payload = make_valid_listing_payload()

    res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 201
    data = res.get_json()

    assert data["status"] == "success"
    listing = data["listing"]
    assert listing["title"] == payload["title"]
    assert listing["category"] == "cooked_meals"
    assert listing["total_quantity"] == 40.0
    assert listing["available_quantity"] == 40.0
    assert listing["unit"] == "meals"
    assert listing["status"] == "available"
    assert listing["donor_id"] == user.id
    assert listing["pickup_address"] == payload["pickup_address"]


# 2. Listing donor_id is taken from authenticated user
def test_listing_donor_id_is_taken_from_authenticated_user(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")
    payload = make_valid_listing_payload()

    res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 201
    listing_id = res.get_json()["listing"]["id"]

    db_listing = db.session.get(FoodListing, listing_id)
    assert db_listing is not None
    assert db_listing.donor_id == user.id


# 3. Donor cannot spoof donor_id
def test_donor_cannot_spoof_donor_id(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")
    payload = make_valid_listing_payload()
    payload["donor_id"] = 99999

    res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "donor_id" in data["errors"]


# 4. Invalid category is rejected
def test_invalid_category_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")
    payload = make_valid_listing_payload()
    payload["category"] = "unsupported_junk_food"

    res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "category" in data["errors"]


# 5. Invalid unit is rejected
def test_invalid_unit_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")
    payload = make_valid_listing_payload()
    payload["unit"] = "crates"

    res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "unit" in data["errors"]


# 6. Zero or negative quantity is rejected
def test_zero_or_negative_quantity_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")

    # Zero quantity
    payload_zero = make_valid_listing_payload()
    payload_zero["total_quantity"] = 0
    res_zero = client.post("/api/food-listings", json=payload_zero, headers={"Authorization": f"Bearer {token}"})
    assert res_zero.status_code == 400
    assert "total_quantity" in res_zero.get_json()["errors"]

    # Negative quantity
    payload_neg = make_valid_listing_payload()
    payload_neg["total_quantity"] = -15.5
    res_neg = client.post("/api/food-listings", json=payload_neg, headers={"Authorization": f"Bearer {token}"})
    assert res_neg.status_code == 400
    assert "total_quantity" in res_neg.get_json()["errors"]


# 7. Invalid expiry/preparation date combination is rejected
def test_invalid_expiry_prep_date_combination_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")
    now = datetime.now(timezone.utc)

    # Expiry before preparation
    payload = make_valid_listing_payload()
    payload["prepared_at"] = now.isoformat()
    payload["expiry_time"] = (now - timedelta(hours=2)).isoformat()
    payload["pickup_deadline"] = (now - timedelta(hours=3)).isoformat()

    res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "expiry_time" in data["errors"]


# 8. Pickup deadline after expiry is rejected
def test_pickup_deadline_after_expiry_is_rejected(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")
    now = datetime.now(timezone.utc)

    # Pickup deadline later than expiry
    payload = make_valid_listing_payload()
    payload["prepared_at"] = (now - timedelta(hours=1)).isoformat()
    payload["expiry_time"] = (now + timedelta(hours=4)).isoformat()
    payload["pickup_deadline"] = (now + timedelta(hours=6)).isoformat()

    res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "pickup_deadline" in data["errors"]


# 9. Donor can retrieve their own listings
def test_donor_can_retrieve_own_listings(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")

    # Create two listings
    p1 = make_valid_listing_payload()
    p1["title"] = "Listing One"
    client.post("/api/food-listings", json=p1, headers={"Authorization": f"Bearer {token}"})

    p2 = make_valid_listing_payload()
    p2["title"] = "Listing Two"
    client.post("/api/food-listings", json=p2, headers={"Authorization": f"Bearer {token}"})

    res = client.get("/api/food-listings/my-listings", headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    assert data["total"] == 2
    assert len(data["listings"]) == 2
    # Verify newest first
    assert data["listings"][0]["title"] == "Listing Two"
    assert data["listings"][1]["title"] == "Listing One"


# 10. Donor cannot retrieve another donor's listing
def test_donor_cannot_retrieve_another_donors_listing(app_and_client):
    app, client = app_and_client
    user_a, profile_a, token_a = create_donor(status="verified", org_name="Donor Alpha")
    user_b, profile_b, token_b = create_donor(status="verified", org_name="Donor Beta")

    # Donor A creates listing
    p = make_valid_listing_payload()
    res_a = client.post("/api/food-listings", json=p, headers={"Authorization": f"Bearer {token_a}"})
    listing_id = res_a.get_json()["listing"]["id"]

    # Donor B tries to access Donor A's listing
    res_b = client.get(f"/api/food-listings/{listing_id}", headers={"Authorization": f"Bearer {token_b}"})
    assert res_b.status_code == 404
    assert res_b.get_json()["status"] == "error"


# 11. Donor can update their own listing
def test_donor_can_update_own_listing(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")

    p = make_valid_listing_payload()
    res_create = client.post("/api/food-listings", json=p, headers={"Authorization": f"Bearer {token}"})
    listing_id = res_create.get_json()["listing"]["id"]

    update_payload = {
        "title": "Fresh Vegetable Biryani – Updated",
        "pickup_address": "88 New Address Road, Bengaluru",
        "total_quantity": 60
    }
    res_update = client.put(f"/api/food-listings/{listing_id}", json=update_payload, headers={"Authorization": f"Bearer {token}"})
    assert res_update.status_code == 200
    data = res_update.get_json()
    assert data["status"] == "success"
    assert data["listing"]["title"] == "Fresh Vegetable Biryani – Updated"
    assert data["listing"]["total_quantity"] == 60.0
    assert data["listing"]["available_quantity"] == 60.0

    # Live DB verification
    db_listing = db.session.get(FoodListing, listing_id)
    assert db_listing.title == "Fresh Vegetable Biryani – Updated"
    assert float(db_listing.total_quantity) == 60.0


# 12. Donor cannot update another donor's listing
def test_donor_cannot_update_another_donors_listing(app_and_client):
    app, client = app_and_client
    user_a, profile_a, token_a = create_donor(status="verified", org_name="Donor Alpha 2")
    user_b, profile_b, token_b = create_donor(status="verified", org_name="Donor Beta 2")

    p = make_valid_listing_payload()
    res_a = client.post("/api/food-listings", json=p, headers={"Authorization": f"Bearer {token_a}"})
    listing_id = res_a.get_json()["listing"]["id"]

    res_b = client.put(f"/api/food-listings/{listing_id}", json={"title": "Hacked Title"}, headers={"Authorization": f"Bearer {token_b}"})
    assert res_b.status_code == 404
    assert res_b.get_json()["status"] == "error"


# 13. Donor cannot modify protected fields
def test_donor_cannot_modify_protected_fields(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")

    p = make_valid_listing_payload()
    res_create = client.post("/api/food-listings", json=p, headers={"Authorization": f"Bearer {token}"})
    listing_id = res_create.get_json()["listing"]["id"]

    protected_payloads = [
        {"donor_id": 999},
        {"id": 888},
        {"available_quantity": 500},
        {"status": "available"},
        {"created_at": "2026-01-01T00:00:00"}
    ]

    for payload in protected_payloads:
        res = client.put(f"/api/food-listings/{listing_id}", json=payload, headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 400
        assert res.get_json()["status"] == "error"


# 14. Total quantity cannot be reduced below already claimed quantity
def test_total_quantity_cannot_be_reduced_below_claimed_quantity(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")

    p = make_valid_listing_payload()
    p["total_quantity"] = 50
    res_create = client.post("/api/food-listings", json=p, headers={"Authorization": f"Bearer {token}"})
    listing_id = res_create.get_json()["listing"]["id"]

    # Simulate 30 meals claimed -> available_quantity becomes 20
    db_listing = db.session.get(FoodListing, listing_id)
    db_listing.available_quantity = Decimal("20.00")
    db.session.commit()

    # Attempt to reduce total_quantity to 25 (claimed is 30, so 25 is invalid)
    res_fail = client.put(f"/api/food-listings/{listing_id}", json={"total_quantity": 25}, headers={"Authorization": f"Bearer {token}"})
    assert res_fail.status_code == 400
    assert "already claimed quantity" in res_fail.get_json()["message"]

    # Valid reduction: total_quantity reduced to 35 (>= 30 claimed, available becomes 5)
    res_ok = client.put(f"/api/food-listings/{listing_id}", json={"total_quantity": 35}, headers={"Authorization": f"Bearer {token}"})
    assert res_ok.status_code == 200
    assert res_ok.get_json()["listing"]["total_quantity"] == 35.0
    assert res_ok.get_json()["listing"]["available_quantity"] == 5.0


# 15. Donor can cancel an eligible listing
def test_donor_can_cancel_eligible_listing(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")

    p = make_valid_listing_payload()
    res_create = client.post("/api/food-listings", json=p, headers={"Authorization": f"Bearer {token}"})
    listing_id = res_create.get_json()["listing"]["id"]

    res_cancel = client.patch(f"/api/food-listings/{listing_id}/cancel", headers={"Authorization": f"Bearer {token}"})
    assert res_cancel.status_code == 200
    data = res_cancel.get_json()
    assert data["status"] == "success"
    assert data["listing"]["status"] == "cancelled"

    # DB verification
    db_listing = db.session.get(FoodListing, listing_id)
    assert db_listing.status == "cancelled"


# 16. Donor cannot cancel a fully claimed listing
def test_donor_cannot_cancel_fully_claimed_listing(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")

    p = make_valid_listing_payload()
    res_create = client.post("/api/food-listings", json=p, headers={"Authorization": f"Bearer {token}"})
    listing_id = res_create.get_json()["listing"]["id"]

    # Set status to fully_claimed in DB
    db_listing = db.session.get(FoodListing, listing_id)
    db_listing.status = "fully_claimed"
    db_listing.available_quantity = Decimal("0.00")
    db.session.commit()

    res_cancel = client.patch(f"/api/food-listings/{listing_id}/cancel", headers={"Authorization": f"Bearer {token}"})
    assert res_cancel.status_code == 400
    assert "fully claimed" in res_cancel.get_json()["message"]


# 17. Pending donor cannot create listings
def test_pending_donor_cannot_create_listings(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="pending")
    payload = make_valid_listing_payload()

    res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403
    assert res.get_json()["status"] == "error"
    assert res.get_json()["account_status"] == "pending"


# 18. Suspended donor cannot create listings
def test_suspended_donor_cannot_create_listings(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="suspended")
    payload = make_valid_listing_payload()

    res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res.status_code == 403
    assert res.get_json()["account_status"] == "suspended"


# 19. NGO cannot create or manage donor listings
def test_ngo_cannot_create_or_manage_donor_listings(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo(status="verified")
    payload = make_valid_listing_payload()

    # NGO POST blocked
    res_post = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_post.status_code == 403
    assert "not authorized" in res_post.get_json()["message"]

    # NGO GET my-listings blocked
    res_get = client.get("/api/food-listings/my-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_get.status_code == 403

    # NGO PUT blocked
    res_put = client.put("/api/food-listings/1", json={"title": "NGO Title"}, headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_put.status_code == 403

    # NGO PATCH cancel blocked
    res_patch = client.patch("/api/food-listings/1/cancel", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_patch.status_code == 403


# 20. Missing JWT returns 401
def test_missing_jwt_returns_401(app_and_client):
    app, client = app_and_client
    payload = make_valid_listing_payload()

    res_post = client.post("/api/food-listings", json=payload)
    assert res_post.status_code == 401

    res_get = client.get("/api/food-listings/my-listings")
    assert res_get.status_code == 401

    res_put = client.put("/api/food-listings/1", json={"title": "Any"})
    assert res_put.status_code == 401

    res_cancel = client.patch("/api/food-listings/1/cancel")
    assert res_cancel.status_code == 401


# 21. Database failure rolls back safely
def test_database_failure_rolls_back_safely(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")
    payload = make_valid_listing_payload()

    with patch("database.db.db.session.commit", side_effect=Exception("Simulated commit error")):
        res = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
        assert res.status_code == 500
        data = res.get_json()
        assert data["status"] == "error"
        assert "internal server error" in data["message"].lower()
        # Ensure no SQL / stack trace exposure
        assert "Simulated commit error" not in str(data)

    # Verify nothing was committed
    db.session.rollback()
    listings = db.session.scalars(db.select(FoodListing).where(FoodListing.donor_id == user.id)).all()
    assert len(listings) == 0


# 22. Password hashes or internal details are never returned
def test_password_hashes_or_internal_details_never_returned(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")
    payload = make_valid_listing_payload()

    # POST response check
    res_post = client.post("/api/food-listings", json=payload, headers={"Authorization": f"Bearer {token}"})
    assert res_post.status_code == 201
    post_str = str(res_post.get_json())
    assert "password_hash" not in post_str
    assert user.password_hash not in post_str

    listing_id = res_post.get_json()["listing"]["id"]

    # GET response check
    res_get = client.get(f"/api/food-listings/{listing_id}", headers={"Authorization": f"Bearer {token}"})
    assert res_get.status_code == 200
    assert "password_hash" not in str(res_get.get_json())

    # PUT response check
    res_put = client.put(f"/api/food-listings/{listing_id}", json={"title": "No Password Leak"}, headers={"Authorization": f"Bearer {token}"})
    assert res_put.status_code == 200
    assert "password_hash" not in str(res_put.get_json())

    # PATCH response check
    res_cancel = client.patch(f"/api/food-listings/{listing_id}/cancel", headers={"Authorization": f"Bearer {token}"})
    assert res_cancel.status_code == 200
    assert "password_hash" not in str(res_cancel.get_json())


# 23. Cannot cancel already cancelled or expired listings
def test_cannot_cancel_already_cancelled_or_expired_listing(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")

    p = make_valid_listing_payload()
    res = client.post("/api/food-listings", json=p, headers={"Authorization": f"Bearer {token}"})
    listing_id = res.get_json()["listing"]["id"]

    # First cancel succeeds
    client.patch(f"/api/food-listings/{listing_id}/cancel", headers={"Authorization": f"Bearer {token}"})

    # Second cancel must fail with 400
    res_dup = client.patch(f"/api/food-listings/{listing_id}/cancel", headers={"Authorization": f"Bearer {token}"})
    assert res_dup.status_code == 400
    assert "already cancelled" in res_dup.get_json()["message"]


# 24. Cannot update cancelled or expired listings
def test_cannot_update_cancelled_or_expired_listing(app_and_client):
    app, client = app_and_client
    user, profile, token = create_donor(status="verified")

    p = make_valid_listing_payload()
    res = client.post("/api/food-listings", json=p, headers={"Authorization": f"Bearer {token}"})
    listing_id = res.get_json()["listing"]["id"]

    # Cancel the listing
    client.patch(f"/api/food-listings/{listing_id}/cancel", headers={"Authorization": f"Bearer {token}"})

    # Update attempt on cancelled listing must fail
    res_update = client.put(f"/api/food-listings/{listing_id}", json={"title": "Updated Dead Listing"}, headers={"Authorization": f"Bearer {token}"})
    assert res_update.status_code == 400
    assert "Cannot update food listing with status 'cancelled'" in res_update.get_json()["message"]
