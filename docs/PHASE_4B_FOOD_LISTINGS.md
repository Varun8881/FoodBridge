# FoodBridge – Phase 4B Food Listings Management API Documentation

**Module**: Food Listings Management  
**API Prefix**: `/api/food-listings`  
**Target Root**: `E:\FoodBridge`  
**Authorization**: JWT Bearer Token (`flask-jwt-extended`) + Live MySQL Database Verification  
**Database**: MySQL 8.0 (`foodbridge_db`) | Test: `foodbridge_test_db`  

---

## 1. Overview & Architecture

Phase 4B provides the core surplus food donation listing lifecycle for FoodBridge. Verified food donors can post available food batches, inspect their own active listings, update details, and cancel listings prior to fulfillment.

### Core Security & Food Safety Principles:
1. **Live Database Authorization**:
   - Every protected route is guarded by `@role_required("donor")` and `@verified_required`.
   - On every request, identity is extracted from JWT claims (`sub`) and checked against live MySQL state. Pending, rejected, or suspended donors are blocked with `403 Forbidden`. NGOs and Admins are blocked with `403 Forbidden`.
2. **Horizontal Access Control (Ownership Guard)**:
   - Donors can only inspect, update, or cancel their own listings (`listing.donor_id == user.id`).
   - Querying or attempting to modify another donor's listing returns `404 Not Found` to prevent donor enumeration.
3. **Immutability of System & Identity Attributes**:
   - `donor_id` is assigned strictly from the authenticated JWT session. Any attempt to supply `donor_id`, `id`, `available_quantity`, or `status` in request bodies is rejected with `400 Bad Request` via Marshmallow's strict `unknown = RAISE`.
4. **Food Safety & Temporal Invariants**:
   - Date fields are validated:
     - `expiry_time > prepared_at`
     - `pickup_deadline <= expiry_time`
     - `pickup_deadline >= prepared_at`
   - Quantities must strictly be greater than zero (`total_quantity > 0`).
   - Updates cannot reduce `total_quantity` below already claimed quantity (`total_quantity - available_quantity`).
   - Expired or cancelled listings cannot be edited or re-cancelled.
5. **No Food Safety Certification Claims**:
   - The platform collects and stores preparation, expiry, and storage handling instructions for recipient NGO awareness; it does not claim to certify food safety.

---

## 2. Supported ENUMs

### Categories (`category`)
- `cooked_meals`
- `raw_ingredients`
- `packaged_food`
- `baked_goods`
- `fruits_vegetables`
- `beverages`
- `other`

### Units (`unit`)
- `kg`
- `meals`
- `packets`
- `liters`
- `trays`
- `boxes`

### Statuses (`status`)
- `available`
- `partially_claimed`
- `fully_claimed`
- `expired`
- `cancelled`

---

## 3. API Endpoints

### 3.1 Create Food Listing
- **Endpoint**: `POST /api/food-listings`
- **Access**: Authenticated Verified Donor (`role="donor"`, `status="verified"`)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  Content-Type: application/json
  ```

#### Request Payload
```json
{
  "title": "Fresh Vegetable Biryani & Raita",
  "category": "cooked_meals",
  "total_quantity": 40.0,
  "unit": "meals",
  "prepared_at": "2026-11-24T11:00:00Z",
  "expiry_time": "2026-11-24T20:00:00Z",
  "pickup_deadline": "2026-11-24T18:00:00Z",
  "pickup_address": "42 Commercial Street, Tasker Town, Bengaluru",
  "storage_handling_instructions": "Store hot above 65C. Consume within 6 hours.",
  "image_url": "https://example.com/images/biryani.jpg"
}
```

#### Success Response (`201 Created`)
```json
{
  "status": "success",
  "message": "Food listing created successfully.",
  "listing": {
    "id": 1,
    "donor_id": 3,
    "title": "Fresh Vegetable Biryani & Raita",
    "category": "cooked_meals",
    "total_quantity": 40.0,
    "available_quantity": 40.0,
    "unit": "meals",
    "prepared_at": "2026-11-24T11:00:00",
    "expiry_time": "2026-11-24T20:00:00",
    "pickup_deadline": "2026-11-24T18:00:00",
    "pickup_address": "42 Commercial Street, Tasker Town, Bengaluru",
    "storage_handling_instructions": "Store hot above 65C. Consume within 6 hours.",
    "image_url": "https://example.com/images/biryani.jpg",
    "status": "available",
    "created_at": "2026-11-24T12:00:00",
    "updated_at": "2026-11-24T12:00:00"
  }
}
```

---

### 3.2 Get My Listings
- **Endpoint**: `GET /api/food-listings/my-listings`
- **Access**: Authenticated Verified Donor (`role="donor"`, `status="verified"`)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  ```
- **Query Parameters**:
  - `page`: Page number (integer, default `1`)
  - `per_page`: Items per page (integer, default `10`, max `100`)
  - `status`: Optional status filter (`available`, `partially_claimed`, `fully_claimed`, `expired`, `cancelled`)

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "listings": [
    {
      "id": 2,
      "donor_id": 3,
      "title": "Fresh Sandwich Platters",
      "category": "packaged_food",
      "total_quantity": 25.0,
      "available_quantity": 25.0,
      "unit": "packets",
      "status": "available",
      "created_at": "2026-11-24T12:15:00"
    },
    {
      "id": 1,
      "donor_id": 3,
      "title": "Fresh Vegetable Biryani & Raita",
      "category": "cooked_meals",
      "total_quantity": 40.0,
      "available_quantity": 40.0,
      "unit": "meals",
      "status": "available",
      "created_at": "2026-11-24T12:00:00"
    }
  ],
  "total": 2,
  "page": 1,
  "per_page": 10,
  "pages": 1
}
```

---

### 3.3 Get Listing Details
- **Endpoint**: `GET /api/food-listings/<listing_id>`
- **Access**: Authenticated Verified Donor (Owner Only)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  ```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "listing": {
    "id": 1,
    "donor_id": 3,
    "title": "Fresh Vegetable Biryani & Raita",
    "category": "cooked_meals",
    "total_quantity": 40.0,
    "available_quantity": 40.0,
    "unit": "meals",
    "status": "available"
  }
}
```

#### Unauthorized Access (`404 Not Found`)
```json
{
  "status": "error",
  "message": "Food listing not found."
}
```

---

### 3.4 Update Food Listing
- **Endpoint**: `PUT /api/food-listings/<listing_id>`
- **Access**: Authenticated Verified Donor (Owner Only)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  Content-Type: application/json
  ```

#### Request Payload
```json
{
  "title": "Fresh Vegetable Biryani & Raita – Extra Portions",
  "total_quantity": 55.0,
  "pickup_address": "42 Commercial Street (Back Gate), Bengaluru"
}
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Food listing updated successfully.",
  "listing": {
    "id": 1,
    "title": "Fresh Vegetable Biryani & Raita – Extra Portions",
    "total_quantity": 55.0,
    "available_quantity": 55.0,
    "pickup_address": "42 Commercial Street (Back Gate), Bengaluru",
    "updated_at": "2026-11-24T12:20:00"
  }
}
```

---

### 3.5 Cancel Food Listing
- **Endpoint**: `PATCH /api/food-listings/<listing_id>/cancel`
- **Access**: Authenticated Verified Donor (Owner Only)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  ```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Food listing cancelled successfully.",
  "listing": {
    "id": 1,
    "status": "cancelled",
    "updated_at": "2026-11-24T12:25:00"
  }
}
```

---

## 4. Error Responses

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
  "message": "Access forbidden: role 'ngo' is not authorized for this action."
}
```

### Unverified Status (`403 Forbidden`)
```json
{
  "status": "error",
  "message": "Account is pending verification by an administrator.",
  "account_status": "pending"
}
```

### Validation Failure (`400 Bad Request`)
```json
{
  "status": "error",
  "message": "Validation failed.",
  "errors": {
    "expiry_time": [
      "Expiry time must be later than preparation time."
    ]
  }
}
```

### Quantity Reduction Conflict (`400 Bad Request`)
```json
{
  "status": "error",
  "message": "Total quantity cannot be reduced below already claimed quantity of 30.00."
}
```

### Invalid Cancellation State (`400 Bad Request`)
```json
{
  "status": "error",
  "message": "Cannot cancel a fully claimed food listing."
}
```

---

## 5. Test Suite Verification

Phase 4B is covered by 24 dedicated integration tests in `backend/tests/test_food_listings.py`:

| # | Test Function Name | Description | Result |
|---|---|---|---|
| 1 | `test_verified_donor_can_create_listing` | Verified donor posts listing with full payload | **PASSED** |
| 2 | `test_listing_donor_id_is_taken_from_authenticated_user` | Confirms `donor_id` mapped strictly from auth user in DB | **PASSED** |
| 3 | `test_donor_cannot_spoof_donor_id` | Supplying `donor_id` rejected with 400 | **PASSED** |
| 4 | `test_invalid_category_is_rejected` | Invalid category rejected with 400 | **PASSED** |
| 5 | `test_invalid_unit_is_rejected` | Invalid unit rejected with 400 | **PASSED** |
| 6 | `test_zero_or_negative_quantity_is_rejected` | Zero/negative `total_quantity` rejected with 400 | **PASSED** |
| 7 | `test_invalid_expiry_prep_date_combination_is_rejected` | Expiry before/equal to preparation rejected with 400 | **PASSED** |
| 8 | `test_pickup_deadline_after_expiry_is_rejected` | Pickup deadline later than expiry rejected with 400 | **PASSED** |
| 9 | `test_donor_can_retrieve_own_listings` | Verifies `/my-listings` ordering and ownership | **PASSED** |
| 10 | `test_donor_cannot_retrieve_another_donors_listing` | Accessing another donor's listing returns 404 | **PASSED** |
| 11 | `test_donor_can_update_own_listing` | Verified owner updates listing attributes | **PASSED** |
| 12 | `test_donor_cannot_update_another_donors_listing` | Updating another donor's listing returns 404 | **PASSED** |
| 13 | `test_donor_cannot_modify_protected_fields` | Submitting `donor_id`, `id`, `available_quantity`, `status` rejected with 400 | **PASSED** |
| 14 | `test_total_quantity_cannot_be_reduced_below_claimed_quantity` | Enforces claimed quantity integrity on updates | **PASSED** |
| 15 | `test_donor_can_cancel_eligible_listing` | Owner cancels available listing | **PASSED** |
| 16 | `test_donor_cannot_cancel_fully_claimed_listing` | Cancelling fully claimed listing rejected with 400 | **PASSED** |
| 17 | `test_pending_donor_cannot_create_listings` | Pending account blocked with 403 | **PASSED** |
| 18 | `test_suspended_donor_cannot_create_listings` | Suspended account blocked with 403 | **PASSED** |
| 19 | `test_ngo_cannot_create_or_manage_donor_listings` | NGO account blocked from all donor endpoints with 403 | **PASSED** |
| 20 | `test_missing_jwt_returns_401` | Unauthenticated requests return 401 | **PASSED** |
| 21 | `test_database_failure_rolls_back_safely` | Commit failure triggers transaction rollback without SQL leakage | **PASSED** |
| 22 | `test_password_hashes_or_internal_details_never_returned` | Confirms password hashes and SQL details never appear in responses | **PASSED** |
| 23 | `test_cannot_cancel_already_cancelled_or_expired_listing` | Duplicate cancellation rejected with 400 | **PASSED** |
| 24 | `test_cannot_update_cancelled_or_expired_listing` | Updating cancelled listing rejected with 400 | **PASSED** |

---

## 6. Verification Summary
- **Complete Test Suite**: **68 tests** (30 Phase 3 + 14 Phase 4A + 24 Phase 4B), all passing in 23.45s.
- **Production Database**: `foodbridge_db` row counts remain completely untouched.
