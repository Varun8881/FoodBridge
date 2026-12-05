# FoodBridge – Phase 5B NGO Food Listings Browsing API Documentation

**Module**: NGO Food Listings Browsing  
**API Prefix**: `/api/ngo/food-listings`  
**Target Root**: `E:\FoodBridge`  
**Authorization**: JWT Bearer Token (`flask-jwt-extended`) + Live MySQL Database Verification  
**Database**: MySQL 8.0 (`foodbridge_db`) | Test: `foodbridge_test_db`  

---

## 1. Overview & Architecture

Phase 5B introduces food donation browsing endpoints specifically for verified NGOs (charities, food banks, shelters, and relief trusts). This module operates under a dedicated, isolated route prefix (`/api/ngo/food-listings`) to ensure complete separation from the donor food listing management endpoints (`/api/food-listings`).

### Core Security & Privacy Principles:
1. **Live Role & Status Authorization**:
   - Both listing browsing and individual item inspection are protected by `@role_required("ngo")` and `@verified_required`.
   - On every request, identity (`sub`) is extracted from the JWT token and resolved against live MySQL records.
   - Donors and Admins are rejected with `403 Forbidden`.
   - Unverified NGO accounts (`pending`, `rejected`, `suspended`) are immediately rejected with `403 Forbidden`.
2. **Active Availability Filters (SQLAlchemy Query Engine)**:
   - NGOs only see listings that are currently available for claiming.
   - Filter criteria enforced in SQL:
     - `status IN ('available', 'partially_claimed')`
     - `available_quantity > 0`
     - `pickup_deadline > UTC_TIMESTAMP()`
     - `expiry_time > UTC_TIMESTAMP()`
   - Fully claimed, cancelled, expired, or past-deadline listings are automatically excluded from lists and return `404 Not Found` if queried by ID.
3. **Donor Privacy Protection**:
   - While browsing, the donor's exact street address and personal contact phone number are strictly suppressed from all API responses.
   - Only organizational identity (`donor_organization_name`, `donor_organization_type`) and general city (`donor_city`) are exposed.
   - Exact pickup location and liaison contacts will be securely revealed only in later phases after an approved claim.
4. **No Certification Claims**:
   - The platform provides storage and handling instructions for recipient NGO awareness; it does not claim to certify food safety.

---

## 2. API Endpoints

### 2.1 Browse Available Food Listings
- **Endpoint**: `GET /api/ngo/food-listings`
- **Access**: Authenticated Verified NGO (`role="ngo"`, `status="verified"`)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  ```
- **Query Parameters**:
  | Parameter | Type | Required | Default | Constraints | Description |
  |---|---|---|---|---|---|
  | `page` | integer | No | `1` | `>= 1` | Pagination page number |
  | `per_page` | integer | No | `10` | `1` - `50` | Maximum items per page |
  | `category` | string | No | None | One of `VALID_FOOD_CATEGORIES` | Filter by food category |
  | `city` | string | No | None | Max 100 chars | Filter by donor city (case-insensitive) |
  | `search` | string | No | None | Max 150 chars | Substring search on listing title |

#### Permitted `category` ENUM Values:
- `cooked_meals`
- `raw_ingredients`
- `packaged_food`
- `baked_goods`
- `fruits_vegetables`
- `beverages`
- `other`

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "listings": [
    {
      "id": 12,
      "title": "Fresh Vegetable Biryani & Raita",
      "category": "cooked_meals",
      "total_quantity": 40.0,
      "available_quantity": 40.0,
      "unit": "meals",
      "image_url": "https://example.com/images/biryani.jpg",
      "prepared_at": "2026-11-24T11:00:00",
      "expiry_time": "2026-11-24T20:00:00",
      "pickup_deadline": "2026-11-24T18:00:00",
      "storage_handling_instructions": "Keep hot above 65C. Consume within 6 hours.",
      "status": "available",
      "donor_organization_name": "Royal Kitchens",
      "donor_organization_type": "restaurant",
      "donor_city": "Bengaluru",
      "created_at": "2026-11-24T11:30:00",
      "updated_at": "2026-11-24T11:30:00"
    }
  ],
  "total": 1,
  "page": 1,
  "per_page": 10,
  "pages": 1
}
```

---

### 2.2 View Individual Available Food Listing
- **Endpoint**: `GET /api/ngo/food-listings/<listing_id>`
- **Access**: Authenticated Verified NGO (`role="ngo"`, `status="verified"`)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  ```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "listing": {
    "id": 12,
    "title": "Fresh Vegetable Biryani & Raita",
    "category": "cooked_meals",
    "total_quantity": 40.0,
    "available_quantity": 40.0,
    "unit": "meals",
    "image_url": "https://example.com/images/biryani.jpg",
    "prepared_at": "2026-11-24T11:00:00",
    "expiry_time": "2026-11-24T20:00:00",
    "pickup_deadline": "2026-11-24T18:00:00",
    "storage_handling_instructions": "Keep hot above 65C. Consume within 6 hours.",
    "status": "available",
    "donor_organization_name": "Royal Kitchens",
    "donor_organization_type": "restaurant",
    "donor_city": "Bengaluru",
    "created_at": "2026-11-24T11:30:00",
    "updated_at": "2026-11-24T11:30:00"
  }
}
```

#### Unavailable / Past-Deadline / Nonexistent Listing (`404 Not Found`)
```json
{
  "status": "error",
  "message": "Available food listing not found."
}
```

---

## 3. Error Responses

### Missing/Invalid Token (`401 Unauthorized`)
```json
{
  "status": "error",
  "message": "Authorization header missing or invalid format (Bearer token required)."
}
```

### Unauthorized Role (`403 Forbidden`)
```json
{
  "status": "error",
  "message": "Access forbidden: role 'donor' is not authorized for this action."
}
```

### Unverified Account Status (`403 Forbidden`)
```json
{
  "status": "error",
  "message": "Account is pending verification by an administrator.",
  "account_status": "pending"
}
```

### Query Parameter Validation Failure (`400 Bad Request`)
```json
{
  "status": "error",
  "message": "Invalid query parameters.",
  "errors": {
    "per_page": [
      "Per page must be between 1 and 50."
    ],
    "page": [
      "Page must be a positive integer (minimum 1)."
    ],
    "category": [
      "Invalid category. Must be one of: cooked_meals, raw_ingredients, packaged_food, baked_goods, fruits_vegetables, beverages, other."
    ]
  }
}
```

---

## 4. Test Suite Coverage

The NGO food listing browsing module is covered by 22 dedicated integration tests in `backend/tests/test_ngo_food_listings.py`:

| # | Test Function Name | Tested Scenario | Result |
|---|---|---|---|
| 1 | `test_verified_ngo_can_browse_available_listings` | Verified NGO retrieves active listings list | **PASSED** |
| 2 | `test_verified_ngo_can_view_individual_available_listing` | Verified NGO retrieves single available listing detail | **PASSED** |
| 3 | `test_fully_claimed_listings_are_excluded` | Fully claimed listings excluded from list and return 404 on GET | **PASSED** |
| 4 | `test_cancelled_listings_are_excluded` | Cancelled listings excluded from list and return 404 on GET | **PASSED** |
| 5 | `test_expired_listings_are_excluded` | Expired listings excluded from list and return 404 on GET | **PASSED** |
| 6 | `test_listings_with_zero_available_quantity_are_excluded` | Listings with `available_quantity=0` excluded and return 404 | **PASSED** |
| 7 | `test_listings_past_pickup_deadline_are_excluded` | Listings past pickup deadline excluded and return 404 | **PASSED** |
| 8 | `test_category_filter_works` | `?category=` query filter accurately matches target category | **PASSED** |
| 9 | `test_city_filter_works` | `?city=` query filter matches donor's city case-insensitively | **PASSED** |
| 10 | `test_search_by_title_works` | `?search=` query filter matches title substrings | **PASSED** |
| 11 | `test_pagination_works` | `page` and `per_page` pagination logic and metadata | **PASSED** |
| 12 | `test_invalid_page_is_rejected` | Negative, zero, or non-integer `page` rejected with 400 | **PASSED** |
| 13 | `test_invalid_per_page_is_rejected` | Negative, zero, or non-integer `per_page` rejected with 400 | **PASSED** |
| 14 | `test_per_page_above_50_is_rejected` | `per_page` > 50 rejected with 400 | **PASSED** |
| 15 | `test_invalid_category_is_rejected` | Invalid category rejected with 400 | **PASSED** |
| 16 | `test_ngo_cannot_see_donor_phone_or_exact_address` | Privacy check: donor phone and street address omitted | **PASSED** |
| 17 | `test_missing_listing_returns_404` | Nonexistent listing ID returns 404 | **PASSED** |
| 18 | `test_pending_ngo_cannot_browse` | Pending account blocked from list and detail with 403 | **PASSED** |
| 19 | `test_suspended_ngo_cannot_browse` | Suspended account blocked from list and detail with 403 | **PASSED** |
| 20 | `test_donor_cannot_access_ngo_browsing_endpoints` | Donor token blocked from NGO browsing endpoints with 403 | **PASSED** |
| 21 | `test_missing_jwt_returns_401` | Missing Authorization header returns 401 | **PASSED** |
| 22 | `test_password_hashes_and_internal_details_never_returned` | Confirms password hashes and database internals never appear | **PASSED** |

---

## 5. Verification Summary
- **Complete Test Suite**: **105 total tests** (30 Phase 3 + 14 Phase 4A + 24 Phase 4B + 15 Phase 5A + 22 Phase 5B), all passing in 41.63s.
- **Production Database**: `foodbridge_db` primary database row counts remained completely untouched.
- **Route Coexistence**: Donor listing management (`/api/food-listings`) and NGO listing browsing (`/api/ngo/food-listings`) operate cleanly with zero conflicts.
