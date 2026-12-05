import uuid
import concurrent.futures
from datetime import datetime, timezone, timedelta
from decimal import Decimal
from unittest.mock import patch
import pytest
from app import create_app
from database.db import db, get_test_database_uri, assert_test_database_isolation
from app.models import User, DonorProfile, NgoProfile, FoodListing, DonationRequest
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


def unique_email(prefix="pytest"):
    return f"{prefix}_{uuid.uuid4().hex[:10]}@testbridge.com"


def create_ngo_user(status="verified", ngo_name="Seva Relief Foundation"):
    """Helper to create an isolated NGO in foodbridge_test_db."""
    email = unique_email("pytest_ngo")
    user = User(
        email=email,
        full_name="Meera Nair",
        phone="9876543220",
        password_hash=hash_password("NgoPassword123!"),
        role="ngo",
        status=status
    )
    db.session.add(user)
    db.session.flush()

    profile = NgoProfile(
        user_id=user.id,
        ngo_name=ngo_name,
        registration_number="SEVA-KA-2026",
        contact_person="Meera Nair",
        phone="080-88776655",
        operational_address="15 Gandhi Nagar",
        city="Bengaluru",
        pincode="560009",
        beneficiary_capacity=350
    )
    db.session.add(profile)
    db.session.commit()
    token = generate_access_token_for_user(user)
    return user, profile, token


def create_donor_user(status="verified", org_name="Grand Feast Caterers", city="Bengaluru"):
    """Helper to create an isolated donor in foodbridge_test_db."""
    email = unique_email("pytest_donor")
    user = User(
        email=email,
        full_name="Chef Ramesh",
        phone="9876543221",
        password_hash=hash_password("DonorPassword123!"),
        role="donor",
        status=status
    )
    db.session.add(user)
    db.session.flush()

    profile = DonorProfile(
        user_id=user.id,
        organization_name=org_name,
        org_type="caterer",
        contact_person="Ramesh Babu",
        phone="080-11223344",
        address="100 Residency Road, Sensitive Suite 404",
        city=city,
        pincode="560025",
        fssai_license_no="FSSAI99887766554433"
    )
    db.session.add(profile)
    db.session.commit()
    token = generate_access_token_for_user(user)
    return user, profile, token


def create_food_listing(
    donor_user,
    title="Fresh Paneer Pulao",
    category="cooked_meals",
    total_qty=50,
    available_qty=None,
    unit="meals",
    status="available",
    expiry_offset_hours=8,
    pickup_offset_hours=5,
    prep_offset_hours=-2,
    pickup_address="100 Residency Road, Sensitive Suite 404, Bengaluru"
):
    """Helper to insert a food listing into foodbridge_test_db."""
    now = datetime.now(timezone.utc).replace(tzinfo=None)
    if available_qty is None:
        available_qty = total_qty
    listing = FoodListing(
        donor_id=donor_user.id,
        title=title,
        category=category,
        total_quantity=Decimal(str(total_qty)),
        available_quantity=Decimal(str(available_qty)),
        unit=unit,
        prepared_at=now + timedelta(hours=prep_offset_hours),
        expiry_time=now + timedelta(hours=expiry_offset_hours),
        pickup_deadline=now + timedelta(hours=pickup_offset_hours),
        pickup_address=pickup_address,
        storage_handling_instructions="Keep hot above 65C.",
        status=status,
        image_url="https://example.com/images/pulao.jpg"
    )
    db.session.add(listing)
    db.session.commit()
    return listing


def create_donation_request_record(ngo_user, listing, quantity=10, status="pending", notes=None):
    """Helper to insert a donation request directly into foodbridge_test_db."""
    req = DonationRequest(
        food_listing_id=listing.id,
        ngo_id=ngo_user.id,
        requested_quantity=Decimal(str(quantity)),
        request_notes=notes,
        status=status
    )
    db.session.add(req)
    db.session.commit()
    return req


# 1. Verified NGO successfully creates a request
def test_verified_ngo_successfully_creates_request(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50, available_qty=50)

    payload = {
        "food_listing_id": listing.id,
        "requested_quantity": 20.0,
        "request_notes": "Urgent meals needed for night shelter."
    }

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json=payload
    )

    assert res.status_code == 201
    data = res.get_json()
    assert data["status"] == "success"
    assert "donation_request" in data
    req = data["donation_request"]
    assert req["status"] == "pending"
    assert req["requested_quantity"] == 20.0
    assert req["food_listing_id"] == listing.id
    assert req["ngo_id"] == ngo_user.id
    assert req["request_notes"] == "Urgent meals needed for night shelter."
    assert req["listing_title"] == "Fresh Paneer Pulao"
    assert req["donor_organization_name"] == "Grand Feast Caterers"


# 2. Request belongs to the authenticated NGO
def test_request_belongs_to_authenticated_ngo(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=40)

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 15}
    )
    assert res.status_code == 201
    req_id = res.get_json()["donation_request"]["id"]

    db_req = db.session.get(DonationRequest, req_id)
    assert db_req is not None
    assert db_req.ngo_id == ngo_user.id


# 3. Client cannot spoof NGO ID
def test_client_cannot_spoof_ngo_id(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=30)

    payload = {
        "food_listing_id": listing.id,
        "requested_quantity": 10,
        "ngo_id": 9999  # Attempted spoof
    }

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json=payload
    )
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "errors" in data
    assert "ngo_id" in data["errors"]


# 4. Invalid or missing listing ID is rejected
def test_invalid_or_missing_listing_id_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")

    # Nonexistent listing ID -> 404
    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": 999999, "requested_quantity": 10}
    )
    assert res.status_code == 404
    assert res.get_json()["status"] == "error"

    # Missing listing ID -> 400
    res_missing = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"requested_quantity": 10}
    )
    assert res_missing.status_code == 400

    # Non-positive listing ID -> 400
    res_neg = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": 0, "requested_quantity": 10}
    )
    assert res_neg.status_code == 400


# 5. Zero or negative quantity is rejected
def test_zero_or_negative_quantity_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=30)

    # Zero quantity
    res_zero = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 0}
    )
    assert res_zero.status_code == 400

    # Negative quantity
    res_neg = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": -5.5}
    )
    assert res_neg.status_code == 400


# 6. Quantity greater than available quantity is rejected
def test_quantity_greater_than_available_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=30, available_qty=25)

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 25.1}
    )
    assert res.status_code == 400
    assert "exceeds" in res.get_json()["message"]

    # Boundary: exact available quantity is accepted
    res_exact = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 25.0}
    )
    assert res_exact.status_code == 201


# 7. Expired listing cannot be requested
def test_expired_listing_cannot_be_requested(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, expiry_offset_hours=-2)

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10}
    )
    assert res.status_code == 400
    assert "expired" in res.get_json()["message"].lower()


# 8. Listing past pickup deadline cannot be requested
def test_listing_past_pickup_deadline_cannot_be_requested(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, pickup_offset_hours=-1, expiry_offset_hours=5)

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10}
    )
    assert res.status_code == 400
    assert "pickup deadline" in res.get_json()["message"].lower()


# 9. Cancelled listing cannot be requested
def test_cancelled_listing_cannot_be_requested(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, status="cancelled")

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10}
    )
    assert res.status_code == 400
    assert "not available" in res.get_json()["message"]


# 10. Fully claimed listing cannot be requested
def test_fully_claimed_listing_cannot_be_requested(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, status="fully_claimed", available_qty=0)

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10}
    )
    assert res.status_code == 400
    assert "not available" in res.get_json()["message"]


# 11. Pending request does not decrement available quantity
def test_pending_request_does_not_decrement_available_quantity(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50, available_qty=50)

    assert float(listing.available_quantity) == 50.0

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 20}
    )
    assert res.status_code == 201

    # Reload listing from DB and verify stock remains 50.0
    db.session.expire(listing)
    updated_listing = db.session.get(FoodListing, listing.id)
    assert float(updated_listing.available_quantity) == 50.0


# 12. Pending request does not change listing status
def test_pending_request_does_not_change_listing_status(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50, available_qty=50, status="available")

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 50}
    )
    assert res.status_code == 201

    db.session.expire(listing)
    updated_listing = db.session.get(FoodListing, listing.id)
    assert updated_listing.status == "available"


# 13. Duplicate pending request is rejected
def test_duplicate_pending_request_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    # First request succeeds
    res1 = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10}
    )
    assert res1.status_code == 201

    # Duplicate second request is rejected with 409
    res2 = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10}
    )
    assert res2.status_code == 409
    data2 = res2.get_json()
    assert data2["status"] == "error"
    assert "already have an active donation request" in data2["message"]


# 14. Duplicate approved request is rejected
def test_duplicate_approved_request_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    # Create pre-existing approved request
    create_donation_request_record(ngo_user, listing, quantity=15, status="approved")

    # Second request rejected with 409
    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10}
    )
    assert res.status_code == 409
    assert "already have an active donation request" in res.get_json()["message"]


# 15. Rejected or cancelled previous request permits a new request
def test_rejected_or_cancelled_previous_request_permits_new_request(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    # Pre-existing cancelled request
    create_donation_request_record(ngo_user, listing, quantity=10, status="cancelled")

    # New request succeeds
    res_cancel_permits = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 12}
    )
    assert res_cancel_permits.status_code == 201

    # Cancel that new request
    new_req_id = res_cancel_permits.get_json()["donation_request"]["id"]
    client.patch(
        f"/api/ngo/donation-requests/{new_req_id}/cancel",
        headers={"Authorization": f"Bearer {ngo_token}"}
    )

    # Create a rejected request
    create_donation_request_record(ngo_user, listing, quantity=10, status="rejected")

    # New request still succeeds
    res_reject_permits = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 14}
    )
    assert res_reject_permits.status_code == 201


# 16. NGO can list its own requests
def test_ngo_can_list_its_own_requests(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    l1 = create_food_listing(donor_user, title="Listing Alpha")
    l2 = create_food_listing(donor_user, title="Listing Beta")

    create_donation_request_record(ngo_user, l1, quantity=10)
    create_donation_request_record(ngo_user, l2, quantity=15)

    res = client.get(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"}
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    assert len(data["donation_requests"]) == 2
    assert "pagination" in data
    assert data["pagination"]["total_items"] == 2


# 17. NGO cannot view another NGO's requests
def test_ngo_cannot_view_another_ngos_requests(app_and_client):
    app, client = app_and_client
    ngo1, _, token1 = create_ngo_user(status="verified", ngo_name="NGO One")
    ngo2, _, token2 = create_ngo_user(status="verified", ngo_name="NGO Two")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=60)

    req1 = create_donation_request_record(ngo1, listing, quantity=10)
    req2 = create_donation_request_record(ngo2, listing, quantity=20)

    # NGO 1 list should only contain req1
    res1 = client.get("/api/ngo/donation-requests", headers={"Authorization": f"Bearer {token1}"})
    assert res1.status_code == 200
    req_ids_1 = [r["id"] for r in res1.get_json()["donation_requests"]]
    assert req1.id in req_ids_1
    assert req2.id not in req_ids_1

    # NGO 2 list should only contain req2
    res2 = client.get("/api/ngo/donation-requests", headers={"Authorization": f"Bearer {token2}"})
    assert res2.status_code == 200
    req_ids_2 = [r["id"] for r in res2.get_json()["donation_requests"]]
    assert req2.id in req_ids_2
    assert req1.id not in req_ids_2


# 18. Pagination works
def test_pagination_works(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")

    for i in range(3):
        listing = create_food_listing(donor_user, title=f"Batch Pkg {i}")
        create_donation_request_record(ngo_user, listing, quantity=5 + i)

    # Page 1 with per_page=2
    res_p1 = client.get(
        "/api/ngo/donation-requests?page=1&per_page=2",
        headers={"Authorization": f"Bearer {ngo_token}"}
    )
    assert res_p1.status_code == 200
    data_p1 = res_p1.get_json()
    assert len(data_p1["donation_requests"]) == 2
    assert data_p1["pagination"]["page"] == 1
    assert data_p1["pagination"]["per_page"] == 2
    assert data_p1["pagination"]["total_items"] == 3
    assert data_p1["pagination"]["total_pages"] == 2
    assert data_p1["pagination"]["has_next"] is True
    assert data_p1["pagination"]["has_prev"] is False

    # Page 2 with per_page=2
    res_p2 = client.get(
        "/api/ngo/donation-requests?page=2&per_page=2",
        headers={"Authorization": f"Bearer {ngo_token}"}
    )
    assert res_p2.status_code == 200
    data_p2 = res_p2.get_json()
    assert len(data_p2["donation_requests"]) == 1
    assert data_p2["pagination"]["page"] == 2
    assert data_p2["pagination"]["has_next"] is False
    assert data_p2["pagination"]["has_prev"] is True


# 19. Status filter works
def test_status_filter_works(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")

    l1 = create_food_listing(donor_user, title="Listing P")
    l2 = create_food_listing(donor_user, title="Listing C")

    create_donation_request_record(ngo_user, l1, quantity=10, status="pending")
    create_donation_request_record(ngo_user, l2, quantity=15, status="cancelled")

    # Filter pending
    res_p = client.get(
        "/api/ngo/donation-requests?status=pending",
        headers={"Authorization": f"Bearer {ngo_token}"}
    )
    assert res_p.status_code == 200
    items_p = res_p.get_json()["donation_requests"]
    assert len(items_p) == 1
    assert items_p[0]["status"] == "pending"

    # Filter cancelled
    res_c = client.get(
        "/api/ngo/donation-requests?status=cancelled",
        headers={"Authorization": f"Bearer {ngo_token}"}
    )
    assert res_c.status_code == 200
    items_c = res_c.get_json()["donation_requests"]
    assert len(items_c) == 1
    assert items_c[0]["status"] == "cancelled"


# 20. Invalid status is rejected
def test_invalid_status_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")

    res = client.get(
        "/api/ngo/donation-requests?status=in_progress",
        headers={"Authorization": f"Bearer {ngo_token}"}
    )
    assert res.status_code == 400
    assert "Invalid status" in str(res.get_json())


# 21. Invalid pagination is rejected
def test_invalid_pagination_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")

    # page < 1
    res1 = client.get("/api/ngo/donation-requests?page=0", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res1.status_code == 400

    # per_page < 1
    res2 = client.get("/api/ngo/donation-requests?per_page=0", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res2.status_code == 400

    # per_page > 50
    res3 = client.get("/api/ngo/donation-requests?per_page=51", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res3.status_code == 400


# 22. NGO can view its own request details
def test_ngo_can_view_own_request_details(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=30)
    req = create_donation_request_record(ngo_user, listing, quantity=12, notes="Special dietary needs")

    res = client.get(
        f"/api/ngo/donation-requests/{req.id}",
        headers={"Authorization": f"Bearer {ngo_token}"}
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    d = data["donation_request"]
    assert d["id"] == req.id
    assert d["requested_quantity"] == 12.0
    assert d["request_notes"] == "Special dietary needs"
    assert d["food_listing"]["title"] == "Fresh Paneer Pulao"


# 23. Missing request returns 404
def test_missing_request_returns_404(app_and_client):
    app, client = app_and_client
    ngo1, _, token1 = create_ngo_user(status="verified", ngo_name="NGO Alpha")
    ngo2, _, _ = create_ngo_user(status="verified", ngo_name="NGO Beta")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=30)
    req_ngo2 = create_donation_request_record(ngo2, listing, quantity=10)

    # Nonexistent request ID
    res1 = client.get(
        "/api/ngo/donation-requests/999999",
        headers={"Authorization": f"Bearer {token1}"}
    )
    assert res1.status_code == 404

    # Request belongs to another NGO -> returns 404 (isolation)
    res2 = client.get(
        f"/api/ngo/donation-requests/{req_ngo2.id}",
        headers={"Authorization": f"Bearer {token1}"}
    )
    assert res2.status_code == 404


# 24. NGO can cancel its own pending request
def test_ngo_can_cancel_own_pending_request(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=40, available_qty=40)
    req = create_donation_request_record(ngo_user, listing, quantity=10, status="pending")

    res = client.patch(
        f"/api/ngo/donation-requests/{req.id}/cancel",
        headers={"Authorization": f"Bearer {ngo_token}"}
    )
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    assert data["donation_request"]["status"] == "cancelled"

    # Verify listing available_quantity remains unchanged in DB
    db.session.expire(listing)
    updated_listing = db.session.get(FoodListing, listing.id)
    assert float(updated_listing.available_quantity) == 40.0


# 25. NGO cannot cancel another NGO's request
def test_ngo_cannot_cancel_another_ngos_request(app_and_client):
    app, client = app_and_client
    ngo1, _, token1 = create_ngo_user(status="verified", ngo_name="NGO Alpha")
    ngo2, _, _ = create_ngo_user(status="verified", ngo_name="NGO Beta")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=40)
    req2 = create_donation_request_record(ngo2, listing, quantity=10, status="pending")

    res = client.patch(
        f"/api/ngo/donation-requests/{req2.id}/cancel",
        headers={"Authorization": f"Bearer {token1}"}
    )
    assert res.status_code == 404

    # Verify req2 status is still pending
    db.session.expire(req2)
    db_req = db.session.get(DonationRequest, req2.id)
    assert db_req.status == "pending"


# 26. NGO cannot cancel approved/rejected/completed/cancelled requests
def test_ngo_cannot_cancel_non_pending_requests(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    for st in ("approved", "rejected", "completed", "cancelled"):
        req = create_donation_request_record(ngo_user, listing, quantity=5, status=st)
        res = client.patch(
            f"/api/ngo/donation-requests/{req.id}/cancel",
            headers={"Authorization": f"Bearer {ngo_token}"}
        )
        assert res.status_code == 400
        assert "Only pending requests can be cancelled" in res.get_json()["message"]


# 27. Donor cannot access NGO request endpoints
def test_donor_cannot_access_ngo_request_endpoints(app_and_client):
    app, client = app_and_client
    donor_user, _, donor_token = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=40)

    # POST
    res1 = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {donor_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10}
    )
    assert res1.status_code == 403

    # GET list
    res2 = client.get(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {donor_token}"}
    )
    assert res2.status_code == 403

    # GET detail
    res3 = client.get(
        "/api/ngo/donation-requests/1",
        headers={"Authorization": f"Bearer {donor_token}"}
    )
    assert res3.status_code == 403

    # PATCH cancel
    res4 = client.patch(
        "/api/ngo/donation-requests/1/cancel",
        headers={"Authorization": f"Bearer {donor_token}"}
    )
    assert res4.status_code == 403


# 28. Pending and suspended NGOs are blocked
def test_pending_and_suspended_ngos_are_blocked(app_and_client):
    app, client = app_and_client
    pending_ngo, _, pending_token = create_ngo_user(status="pending", ngo_name="Pending NGO")
    suspended_ngo, _, suspended_token = create_ngo_user(status="suspended", ngo_name="Suspended NGO")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=30)

    for token in (pending_token, suspended_token):
        res_post = client.post(
            "/api/ngo/donation-requests",
            headers={"Authorization": f"Bearer {token}"},
            json={"food_listing_id": listing.id, "requested_quantity": 10}
        )
        assert res_post.status_code == 403

        res_list = client.get(
            "/api/ngo/donation-requests",
            headers={"Authorization": f"Bearer {token}"}
        )
        assert res_list.status_code == 403


# 29. Missing JWT returns 401
def test_missing_jwt_returns_401(app_and_client):
    app, client = app_and_client

    assert client.post("/api/ngo/donation-requests", json={"food_listing_id": 1, "requested_quantity": 5}).status_code == 401
    assert client.get("/api/ngo/donation-requests").status_code == 401
    assert client.get("/api/ngo/donation-requests/1").status_code == 401
    assert client.patch("/api/ngo/donation-requests/1/cancel").status_code == 401


# 30. Password hashes, donor phone numbers, exact pickup addresses, and internal information are not exposed
def test_password_hashes_and_private_donor_details_never_exposed(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(
        donor_user,
        total_qty=50,
        pickup_address="100 Residency Road, Sensitive Suite 404, Bengaluru"
    )

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 25}
    )
    assert res.status_code == 201
    body_text = res.get_data(as_text=True)

    # Sensitive fields must never appear
    assert "password_hash" not in body_text
    assert "Sensitive Suite 404" not in body_text
    assert "080-11223344" not in body_text
    assert "9876543221" not in body_text


# 31. Transaction rollback works safely
def test_transaction_rollback_works_safely(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=40)

    # Simulate commit failure during creation
    with patch("database.db.db.session.commit", side_effect=Exception("Simulated DB connection failure")):
        res = client.post(
            "/api/ngo/donation-requests",
            headers={"Authorization": f"Bearer {ngo_token}"},
            json={"food_listing_id": listing.id, "requested_quantity": 10}
        )
        assert res.status_code == 500
        assert res.get_json()["status"] == "error"
        assert "internal server error" in res.get_json()["message"]

    # Verify no orphan request was committed
    reqs = db.session.scalars(
        db.select(DonationRequest).where(DonationRequest.food_listing_id == listing.id)
    ).all()
    assert len(reqs) == 0

    # Also test rollback during cancellation
    req = create_donation_request_record(ngo_user, listing, quantity=10, status="pending")
    with patch("database.db.db.session.commit", side_effect=Exception("Simulated cancel failure")):
        res_cancel = client.patch(
            f"/api/ngo/donation-requests/{req.id}/cancel",
            headers={"Authorization": f"Bearer {ngo_token}"}
        )
        assert res_cancel.status_code == 500

    # Verify status remained pending
    db.session.expire(req)
    db_req = db.session.get(DonationRequest, req.id)
    assert db_req.status == "pending"


# 32. Decimal precision: Integer quantity accepted
def test_quantity_integer_accepted(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10}
    )
    assert res.status_code == 201
    assert res.get_json()["donation_request"]["requested_quantity"] == 10.0


# 33. Decimal precision: One decimal place accepted
def test_quantity_one_decimal_place_accepted(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10.5}
    )
    assert res.status_code == 201
    assert res.get_json()["donation_request"]["requested_quantity"] == 10.5


# 34. Decimal precision: Two decimal places accepted
def test_quantity_two_decimal_places_accepted(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": "10.50"}
    )
    assert res.status_code == 201
    assert res.get_json()["donation_request"]["requested_quantity"] == 10.5

    # Also test boundary 0.01
    listing2 = create_food_listing(donor_user, total_qty=50)
    res2 = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing2.id, "requested_quantity": 0.01}
    )
    assert res2.status_code == 201
    assert res2.get_json()["donation_request"]["requested_quantity"] == 0.01


# 35. Decimal precision: More than two decimal places rejected
def test_quantity_more_than_two_decimal_places_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    # 10.125 has 3 decimal places
    res1 = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 10.125}
    )
    assert res1.status_code == 400
    data1 = res1.get_json()
    assert data1["status"] == "error"
    assert "Requested quantity cannot have more than 2 decimal places" in str(data1.get("errors", {}))

    # 5.9999 has 4 decimal places
    res2 = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 5.9999}
    )
    assert res2.status_code == 400
    assert "Requested quantity cannot have more than 2 decimal places" in str(res2.get_json().get("errors", {}))


# 36. Decimal precision: More than two decimal places with trailing zero rejected
def test_quantity_more_than_two_decimal_places_with_trailing_zero_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    # "10.500" has 3 decimal places with trailing zero
    res = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": "10.500"}
    )
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "Requested quantity cannot have more than 2 decimal places" in str(data.get("errors", {}))


# 37. Decimal precision: Zero and negative quantities rejected
def test_quantity_zero_and_negative_quantities_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=50)

    # 0
    res_zero = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": 0}
    )
    assert res_zero.status_code == 400
    assert "greater than zero" in str(res_zero.get_json().get("errors", {}))

    # Negative
    res_neg = client.post(
        "/api/ngo/donation-requests",
        headers={"Authorization": f"Bearer {ngo_token}"},
        json={"food_listing_id": listing.id, "requested_quantity": -10.5}
    )
    assert res_neg.status_code == 400
    assert "greater than zero" in str(res_neg.get_json().get("errors", {}))


# 38. Concurrency protection: Simultaneous duplicate requests from the same NGO are serialized
def test_concurrent_duplicate_requests_same_ngo_are_serialized(app_and_client):
    app, _ = app_and_client
    ngo_user, _, ngo_token = create_ngo_user(status="verified")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=100)
    listing_id = listing.id
    ngo_id = ngo_user.id

    def submit_concurrent_request(worker_id):
        with app.test_client() as worker_client:
            return worker_client.post(
                "/api/ngo/donation-requests",
                headers={"Authorization": f"Bearer {ngo_token}"},
                json={"food_listing_id": listing_id, "requested_quantity": 10}
            )

    # Launch two simultaneous requests from the same NGO for the same listing
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        futures = [executor.submit(submit_concurrent_request, i) for i in range(2)]
        responses = [f.result() for f in futures]

    status_codes = sorted([r.status_code for r in responses])
    # One request acquires the row lock on users and succeeds (201).
    # The serialized second request wakes up, executes duplicate check, and is rejected (409).
    assert status_codes == [201, 409]

    # Refresh session to see worker thread commits under REPEATABLE READ
    db.session.rollback()

    # Verify that in foodbridge_test_db, exactly one active request was created
    created_requests = db.session.scalars(
        db.select(DonationRequest).where(
            DonationRequest.food_listing_id == listing_id,
            DonationRequest.ngo_id == ngo_id,
            DonationRequest.status == "pending"
        )
    ).all()
    assert len(created_requests) == 1


# 39. Concurrency protection: Concurrent requests from different NGOs both succeed independently
def test_concurrent_requests_different_ngos_both_succeed(app_and_client):
    app, _ = app_and_client
    ngo1, _, token1 = create_ngo_user(status="verified", ngo_name="Independent NGO Alpha")
    ngo2, _, token2 = create_ngo_user(status="verified", ngo_name="Independent NGO Beta")
    donor_user, _, _ = create_donor_user(status="verified")
    listing = create_food_listing(donor_user, total_qty=100)
    listing_id = listing.id

    def submit_for_ngo(token):
        with app.test_client() as worker_client:
            return worker_client.post(
                "/api/ngo/donation-requests",
                headers={"Authorization": f"Bearer {token}"},
                json={"food_listing_id": listing_id, "requested_quantity": 15}
            )

    # Both NGOs submit requests simultaneously for the same listing
    with concurrent.futures.ThreadPoolExecutor(max_workers=2) as executor:
        f1 = executor.submit(submit_for_ngo, token1)
        f2 = executor.submit(submit_for_ngo, token2)
        res1 = f1.result()
        res2 = f2.result()

    # Both should succeed independently (row locks on users table are per-user)
    assert res1.status_code == 201
    assert res2.status_code == 201

    # Refresh session to see worker thread commits under REPEATABLE READ
    db.session.rollback()

    all_reqs = db.session.scalars(
        db.select(DonationRequest).where(DonationRequest.food_listing_id == listing_id)
    ).all()
    assert len(all_reqs) == 2
