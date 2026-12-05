import uuid
from datetime import datetime, timezone, timedelta
from decimal import Decimal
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


def unique_email(prefix="pytest"):
    return f"{prefix}_{uuid.uuid4().hex[:10]}@testbridge.com"


def create_ngo_user(status="verified", ngo_name="Relief Trust"):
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
        ngo_name=ngo_name,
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


def create_donor_user(status="verified", org_name="Annapoorna Kitchen", city="Bengaluru"):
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
        address="42 Commercial Street, Tasker Town",
        city=city,
        pincode="560001",
        fssai_license_no="FSSAI11223344556677"
    )
    db.session.add(profile)
    db.session.commit()
    token = generate_access_token_for_user(user)
    return user, profile, token


def create_food_listing(
    donor_user,
    title="Fresh Vegetable Biryani",
    category="cooked_meals",
    total_qty=50,
    available_qty=None,
    unit="meals",
    status="available",
    expiry_offset_hours=8,
    pickup_offset_hours=5,
    prep_offset_hours=-2,
    pickup_address="42 Commercial Street, Secret Backdoor, Bengaluru"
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
        image_url="https://example.com/images/meal.jpg"
    )
    db.session.add(listing)
    db.session.commit()
    return listing


# 1. Verified NGO can browse available listings
def test_verified_ngo_can_browse_available_listings(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    l1 = create_food_listing(donor_user, title="Listing A")
    l2 = create_food_listing(donor_user, title="Listing B")

    res = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    assert data["total"] >= 2
    listing_titles = [item["title"] for item in data["listings"]]
    assert "Listing A" in listing_titles
    assert "Listing B" in listing_titles


# 2. Verified NGO can view an individual available listing
def test_verified_ngo_can_view_individual_available_listing(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified", org_name="Royal Kitchens", city="Bengaluru")

    listing = create_food_listing(donor_user, title="Delicious Thali Meal", category="cooked_meals", total_qty=45)

    res = client.get(f"/api/ngo/food-listings/{listing.id}", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    item = data["listing"]
    assert item["id"] == listing.id
    assert item["title"] == "Delicious Thali Meal"
    assert item["category"] == "cooked_meals"
    assert item["total_quantity"] == 45.0
    assert item["available_quantity"] == 45.0
    assert item["donor_organization_name"] == "Royal Kitchens"
    assert item["donor_city"] == "Bengaluru"
    assert item["donor_organization_type"] == "restaurant"


# 3. Fully claimed listings are excluded
def test_fully_claimed_listings_are_excluded(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    l_claimed = create_food_listing(donor_user, title="Claimed Feast", status="fully_claimed", available_qty=0)

    # Excluded from list
    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert "Claimed Feast" not in [i["title"] for i in res_list.get_json()["listings"]]

    # 404 on individual retrieval
    res_get = client.get(f"/api/ngo/food-listings/{l_claimed.id}", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_get.status_code == 404


# 4. Cancelled listings are excluded
def test_cancelled_listings_are_excluded(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    l_cancelled = create_food_listing(donor_user, title="Cancelled Rice", status="cancelled")

    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert "Cancelled Rice" not in [i["title"] for i in res_list.get_json()["listings"]]

    res_get = client.get(f"/api/ngo/food-listings/{l_cancelled.id}", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_get.status_code == 404


# 5. Expired listings are excluded
def test_expired_listings_are_excluded(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    # Past expiry time
    l_expired = create_food_listing(donor_user, title="Past Expiry Bread", expiry_offset_hours=-1, pickup_offset_hours=-2)

    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert "Past Expiry Bread" not in [i["title"] for i in res_list.get_json()["listings"]]

    res_get = client.get(f"/api/ngo/food-listings/{l_expired.id}", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_get.status_code == 404


# 6. Listings with zero available quantity are excluded
def test_listings_with_zero_available_quantity_are_excluded(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    l_zero = create_food_listing(donor_user, title="Zero Qty Meals", available_qty=0)

    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert "Zero Qty Meals" not in [i["title"] for i in res_list.get_json()["listings"]]

    res_get = client.get(f"/api/ngo/food-listings/{l_zero.id}", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_get.status_code == 404


# 7. Listings past pickup deadline are excluded
def test_listings_past_pickup_deadline_are_excluded(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    # Pickup deadline was 1 hour ago (even though expiry is still 2 hours in future)
    l_past_pickup = create_food_listing(donor_user, title="Past Pickup Time", pickup_offset_hours=-1, expiry_offset_hours=2)

    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert "Past Pickup Time" not in [i["title"] for i in res_list.get_json()["listings"]]

    res_get = client.get(f"/api/ngo/food-listings/{l_past_pickup.id}", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_get.status_code == 404


# 8. Category filter works
def test_category_filter_works(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    create_food_listing(donor_user, title="Hot Sambar Rice", category="cooked_meals")
    create_food_listing(donor_user, title="Fresh Baguettes", category="baked_goods")

    res = client.get("/api/ngo/food-listings?category=cooked_meals", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res.status_code == 200
    titles = [i["title"] for i in res.get_json()["listings"]]
    assert "Hot Sambar Rice" in titles
    assert "Fresh Baguettes" not in titles


# 9. City filter works
def test_city_filter_works(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_blr, p_blr, t_blr = create_donor_user(status="verified", org_name="Bengaluru Donor", city="Bengaluru")
    donor_mys, p_mys, t_mys = create_donor_user(status="verified", org_name="Mysuru Donor", city="Mysuru")

    create_food_listing(donor_blr, title="Bengaluru Pulao")
    create_food_listing(donor_mys, title="Mysuru Pak Sweets")

    res = client.get("/api/ngo/food-listings?city=Bengaluru", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res.status_code == 200
    titles = [i["title"] for i in res.get_json()["listings"]]
    assert "Bengaluru Pulao" in titles
    assert "Mysuru Pak Sweets" not in titles


# 10. Search by title works
def test_search_by_title_works(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    create_food_listing(donor_user, title="Gourmet Dum Biryani")
    create_food_listing(donor_user, title="Assorted Fruit Box")

    res = client.get("/api/ngo/food-listings?search=biryani", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res.status_code == 200
    titles = [i["title"] for i in res.get_json()["listings"]]
    assert "Gourmet Dum Biryani" in titles
    assert "Assorted Fruit Box" not in titles


# 11. Pagination works
def test_pagination_works(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    for i in range(5):
        create_food_listing(donor_user, title=f"Paginated Listing {i}")

    res = client.get("/api/ngo/food-listings?page=1&per_page=2", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res.status_code == 200
    data = res.get_json()
    assert len(data["listings"]) == 2
    assert data["page"] == 1
    assert data["per_page"] == 2
    assert data["total"] >= 5


# 12. Invalid page is rejected
def test_invalid_page_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")

    res_zero = client.get("/api/ngo/food-listings?page=0", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_zero.status_code == 400
    assert "page" in res_zero.get_json()["errors"]

    res_neg = client.get("/api/ngo/food-listings?page=-3", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_neg.status_code == 400
    assert "page" in res_neg.get_json()["errors"]

    res_str = client.get("/api/ngo/food-listings?page=invalid", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_str.status_code == 400


# 13. Invalid per_page is rejected
def test_invalid_per_page_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")

    res_zero = client.get("/api/ngo/food-listings?per_page=0", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_zero.status_code == 400
    assert "per_page" in res_zero.get_json()["errors"]

    res_neg = client.get("/api/ngo/food-listings?per_page=-5", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_neg.status_code == 400


# 14. per_page above 50 is rejected
def test_per_page_above_50_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")

    res_51 = client.get("/api/ngo/food-listings?per_page=51", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_51.status_code == 400
    assert "per_page" in res_51.get_json()["errors"]

    res_100 = client.get("/api/ngo/food-listings?per_page=100", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_100.status_code == 400


# 15. Invalid category is rejected
def test_invalid_category_is_rejected(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")

    res = client.get("/api/ngo/food-listings?category=junk_food_invalid", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res.status_code == 400
    assert "category" in res.get_json()["errors"]


# 16. NGO cannot see donor private phone number or exact pickup address
def test_ngo_cannot_see_donor_phone_or_exact_address(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(
        status="verified",
        org_name="Privacy Safe Kitchen"
    )

    private_address = "Apartment 909, Secret Hidden Floor, Private Street 123"
    listing = create_food_listing(donor_user, title="Privacy Safe Meals", pickup_address=private_address)

    # 1. Inspect list response
    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_list.status_code == 200
    list_str = str(res_list.get_json())

    assert "pickup_address" not in list_str
    assert private_address not in list_str
    assert donor_user.phone not in list_str
    assert donor_profile.phone not in list_str

    # 2. Inspect detail response
    res_detail = client.get(f"/api/ngo/food-listings/{listing.id}", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_detail.status_code == 200
    detail_str = str(res_detail.get_json())

    assert "pickup_address" not in detail_str
    assert private_address not in detail_str
    assert donor_user.phone not in detail_str
    assert donor_profile.phone not in detail_str


# 17. Missing listing returns 404
def test_missing_listing_returns_404(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")

    res = client.get("/api/ngo/food-listings/999999", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res.status_code == 404
    assert res.get_json()["status"] == "error"


# 18. Pending NGO cannot browse
def test_pending_ngo_cannot_browse(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="pending")

    # List endpoint blocked
    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_list.status_code == 403
    assert res_list.get_json()["account_status"] == "pending"

    # Detail endpoint blocked
    res_detail = client.get("/api/ngo/food-listings/1", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_detail.status_code == 403


# 19. Suspended NGO cannot browse
def test_suspended_ngo_cannot_browse(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="suspended")

    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_list.status_code == 403
    assert res_list.get_json()["account_status"] == "suspended"

    res_detail = client.get("/api/ngo/food-listings/1", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_detail.status_code == 403


# 20. Donor cannot access NGO browsing endpoints
def test_donor_cannot_access_ngo_browsing_endpoints(app_and_client):
    app, client = app_and_client
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {donor_token}"})
    assert res_list.status_code == 403
    assert "not authorized" in res_list.get_json()["message"]

    res_detail = client.get("/api/ngo/food-listings/1", headers={"Authorization": f"Bearer {donor_token}"})
    assert res_detail.status_code == 403
    assert "not authorized" in res_detail.get_json()["message"]


# 21. Missing JWT returns 401
def test_missing_jwt_returns_401(app_and_client):
    app, client = app_and_client

    res_list = client.get("/api/ngo/food-listings")
    assert res_list.status_code == 401

    res_detail = client.get("/api/ngo/food-listings/1")
    assert res_detail.status_code == 401


# 22. Password hashes and internal database information never appear in responses
def test_password_hashes_and_internal_details_never_returned(app_and_client):
    app, client = app_and_client
    ngo_user, ngo_profile, ngo_token = create_ngo_user(status="verified")
    donor_user, donor_profile, donor_token = create_donor_user(status="verified")

    listing = create_food_listing(donor_user, title="Secure Listings Check")

    # List response check
    res_list = client.get("/api/ngo/food-listings", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_list.status_code == 200
    list_str = str(res_list.get_json())
    assert "password_hash" not in list_str
    assert donor_user.password_hash not in list_str
    assert ngo_user.password_hash not in list_str

    # Detail response check
    res_detail = client.get(f"/api/ngo/food-listings/{listing.id}", headers={"Authorization": f"Bearer {ngo_token}"})
    assert res_detail.status_code == 200
    detail_str = str(res_detail.get_json())
    assert "password_hash" not in detail_str
    assert donor_user.password_hash not in detail_str
    assert ngo_user.password_hash not in detail_str
