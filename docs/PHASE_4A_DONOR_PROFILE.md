# FoodBridge – Phase 4A Donor Profile Management Documentation

**Module**: Donor Profile Management  
**API Prefix**: `/api/donor`  
**Target Root**: `E:\FoodBridge`  
**Authorization**: JWT Bearer Token (`flask-jwt-extended`) + Live MySQL Database Verification  
**Database**: MySQL 8.0 (`foodbridge_db`) | Test: `foodbridge_test_db`  

---

## 1. Overview & Architecture

Phase 4A introduces dedicated donor profile management endpoints for FoodBridge. These endpoints permit authenticated and verified food donors (restaurants, hotels, bakeries, caterers, supermarkets, individuals) to inspect and maintain their organizational and contact information.

### Security Principles:
1. **Live Role & Status Authorization**:
   - Both `GET` and `PUT` endpoints are guarded by `@role_required("donor")` and `@verified_required`.
   - On every request, identity (`sub`) is extracted from the JWT token and resolved against live MySQL records (`db.session.get(User, user_id)` followed by `db.session.refresh(user)`).
   - Non-donor accounts (e.g. `ngo`, `admin`) are rejected with `403 Forbidden`.
   - Unverified donor accounts (`pending`, `rejected`, `suspended`) are immediately rejected with `403 Forbidden`.
2. **Strict Identity Isolation**:
   - Donors can only inspect and update their own profile linked through their authenticated user identity. No route parameter allows arbitrary access to another user's profile.
3. **Strict Rejection of Protected/Unknown Attributes (unknown = RAISE)**:
   - `id`, `user_id`, `role`, `status`, `email`, `password_hash`, and timestamps cannot be modified via profile update endpoints.
   - Any attempt to supply unauthorized or protected fields (`role`, `status`, `email`, `password`, `password_hash`, `user_id`, etc.) triggers strict Marshmallow rejection (`unknown = RAISE`) returning HTTP 400 Bad Request with validation errors.
   - Database values are guaranteed to remain completely unchanged following any rejected request.
4. **Data Sanitization**:
   - Neither `GET` nor `PUT` responses return `password_hash` or internal security secrets.
5. **Atomic Transactions**:
   - Updates to both the `User` record (`full_name`, `phone`) and `DonorProfile` record (`organization_name`, `address`, etc.) commit within a single database transaction. Failures roll back completely and return a generic error message without disclosing SQL or table internals.

---

## 2. API Endpoints

### 2.1 Get Donor Profile
- **Endpoint**: `GET /api/donor/profile`
- **Access**: Authenticated Donor (`role="donor"`, `status="verified"`)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  ```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Donor profile retrieved successfully.",
  "profile": {
    "user_id": 3,
    "email": "donor@example.com",
    "full_name": "Chef Ramesh",
    "phone": "9876543210",
    "role": "donor",
    "status": "verified",
    "organization_name": "Spice Garden",
    "org_type": "restaurant",
    "contact_person": "Ramesh Kumar",
    "organization_phone": "080-22334455",
    "address": "100 MG Road",
    "city": "Bengaluru",
    "pincode": "560001",
    "fssai_license_no": "FSSAI12345678901234",
    "created_at": "2026-11-24T12:00:00",
    "updated_at": "2026-11-24T12:00:00"
  },
  "data": {
    "user_id": 3,
    "email": "donor@example.com",
    "full_name": "Chef Ramesh",
    "phone": "9876543210",
    "role": "donor",
    "status": "verified",
    "organization_name": "Spice Garden",
    "org_type": "restaurant",
    "contact_person": "Ramesh Kumar",
    "organization_phone": "080-22334455",
    "address": "100 MG Road",
    "city": "Bengaluru",
    "pincode": "560001",
    "fssai_license_no": "FSSAI12345678901234",
    "created_at": "2026-11-24T12:00:00",
    "updated_at": "2026-11-24T12:00:00"
  },
  "user": {
    "id": 3,
    "email": "donor@example.com",
    "full_name": "Chef Ramesh",
    "phone": "9876543210",
    "role": "donor",
    "status": "verified",
    "created_at": "2026-11-24T12:00:00",
    "updated_at": "2026-11-24T12:00:00"
  }
}
```

---

### 2.2 Update Donor Profile
- **Endpoint**: `PUT /api/donor/profile`
- **Access**: Authenticated Donor (`role="donor"`, `status="verified"`)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  Content-Type: application/json
  ```

#### Request Payload
```json
{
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
```

#### Updatable Fields & Validation Rules
| Field | Type | Required | Constraints / Validation | Description |
|---|---|---|---|---|
| `full_name` | string | No | 1 - 150 chars, non-empty | Updates user's personal name |
| `phone` | string | No | 5 - 20 chars, non-empty | Updates user contact phone |
| `organization_name` | string | No | 2 - 255 chars, non-empty | Organization / business name |
| `org_type` | string | No | Must be in `VALID_ORG_TYPES` | Business category enum |
| `contact_person` | string | No | 2 - 150 chars, non-empty | On-site contact person |
| `organization_phone`| string | No | 5 - 20 chars, non-empty | Organization telephone / desk |
| `address` | string | No | Min 3 chars, non-empty | Street / premises address |
| `city` | string | No | 2 - 100 chars, non-empty | City name |
| `pincode` | string | No | 3 - 20 chars, non-empty | Postal code |
| `fssai_license_no` | string | No | Max 100 chars (or null) | Food safety authority license |

#### Permitted `org_type` ENUM Values:
- `restaurant`
- `hotel`
- `bakery`
- `banquet`
- `caterer`
- `supermarket`
- `individual`
- `other`

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Donor profile updated successfully.",
  "profile": {
    "user_id": 3,
    "email": "donor@example.com",
    "full_name": "Executive Chef Ramesh V",
    "phone": "9876549999",
    "role": "donor",
    "status": "verified",
    "organization_name": "Spice Garden Grand",
    "org_type": "hotel",
    "contact_person": "Ramesh V Kumar",
    "organization_phone": "080-88776655",
    "address": "250 Brigade Road",
    "city": "Bengaluru",
    "pincode": "560025",
    "fssai_license_no": "FSSAI999988887777",
    "created_at": "2026-11-24T12:00:00",
    "updated_at": "2026-11-24T12:15:00"
  },
  "data": { ... },
  "user": { ... }
}
```

---

## 3. Error Responses

### Missing or Malformed Token (`401 Unauthorized`)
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

### Unverified Account Status (`403 Forbidden`)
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
    "org_type": [
      "Invalid organization type. Must be one of: restaurant, hotel, bakery, banquet, caterer, supermarket, individual, other."
    ],
    "organization_name": [
      "Field cannot be empty or contain only whitespace."
    ]
  }
}
```

### Internal Error Sanitization (`500 Internal Server Error`)
```json
{
  "status": "error",
  "message": "Failed to update profile due to an internal server error. Please try again later."
}
```

---

## 4. Test Suite Coverage

The donor profile module is covered by 14 dedicated integration tests in `backend/tests/test_donor.py`:

| # | Test Function Name | Tested Scenario | Result |
|---|---|---|---|
| 1 | `test_verified_donor_can_retrieve_profile` | Verified donor retrieves full profile payload | **PASSED** |
| 2 | `test_verified_donor_can_update_profile` | Verified donor updates profile attributes and verifies DB persistence | **PASSED** |
| 3 | `test_pending_donor_cannot_access_profile_management` | Pending donor blocked from GET & PUT with 403 | **PASSED** |
| 4 | `test_suspended_donor_cannot_access_profile_management` | Suspended donor blocked from GET & PUT with 403 | **PASSED** |
| 5 | `test_ngo_cannot_access_donor_profile_endpoints` | NGO account blocked from donor endpoints with 403 | **PASSED** |
| 6 | `test_missing_jwt_returns_401` | Missing Authorization header returns 401 | **PASSED** |
| 7 | `test_invalid_organization_type_is_rejected` | Invalid `org_type` rejected with 400 | **PASSED** |
| 8 | `test_empty_required_fields_are_rejected` | Empty/whitespace strings and empty payload rejected with 400 | **PASSED** |
| 9 | `test_submitting_role_is_rejected` | Submitting `role` strictly rejected with 400; DB role remains untouched | **PASSED** |
| 10 | `test_submitting_status_is_rejected` | Submitting `status` strictly rejected with 400; DB status remains untouched | **PASSED** |
| 11 | `test_submitting_email_is_rejected` | Submitting `email` strictly rejected with 400; DB email remains untouched | **PASSED** |
| 12 | `test_submitting_password_hash_is_rejected` | Submitting `password_hash` strictly rejected with 400; DB hash remains untouched | **PASSED** |
| 13 | `test_database_update_failure_rolls_back_safely` | Commit failure triggers transaction rollback without SQL leakage | **PASSED** |
| 14 | `test_password_hash_is_never_returned` | Confirms `password_hash` is never exposed in GET or PUT responses | **PASSED** |

---

## 5. Verification Summary
- Complete test suite passes: **44 total tests** (30 prior + 14 donor profile tests) in 14.25s.
- `foodbridge_db` primary database row counts remained completely untouched.
