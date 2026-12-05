# FoodBridge – Phase 5A NGO Profile Management API Documentation

**Module**: NGO Profile Management  
**API Prefix**: `/api/ngo`  
**Target Root**: `E:\FoodBridge`  
**Authorization**: JWT Bearer Token (`flask-jwt-extended`) + Live MySQL Database Verification  
**Database**: MySQL 8.0 (`foodbridge_db`) | Test: `foodbridge_test_db`  

---

## 1. Overview & Architecture

Phase 5A provides the NGO Profile Management subsystem for FoodBridge. Verified NGOs (charities, food banks, shelters, and relief trusts) can inspect and maintain their organizational profile, operational address, contact person, phone number, and beneficiary capacity.

### Core Security Principles:
1. **Live Role & Status Authorization**:
   - Both `GET` and `PUT` endpoints are protected by `@role_required("ngo")` and `@verified_required`.
   - On every incoming request, identity (`sub`) is extracted from the JWT token and verified against the live MySQL database (`db.session.get(User, user_id)` followed by `db.session.refresh(user)`).
   - Donors and Admins are rejected with `403 Forbidden`.
   - Unverified accounts (`pending`, `rejected`, `suspended`) are immediately rejected with `403 Forbidden`.
2. **Strict Identity Isolation**:
   - An NGO can only access and update its own linked profile (`user.ngo_profile`).
   - Cross-account access is strictly prevented by resolving profile ownership via the authenticated token identity.
3. **Strict Rejection of Protected Attributes (`unknown = RAISE`)**:
   - `id`, `user_id`, `role`, `status`, `email`, `password_hash`, `password`, and timestamps cannot be modified via profile endpoints.
   - Any attempt to submit unexpected or protected fields triggers Marshmallow `unknown = RAISE` rejection with HTTP `400 Bad Request`.
4. **Data Sanitization**:
   - No endpoint returns `password_hash` or internal security credentials.
5. **Atomic Transactions**:
   - Updates across the `User` record (`full_name`, `phone`) and `NgoProfile` record (`ngo_name`, `operational_address`, `beneficiary_capacity`, etc.) execute within a single transaction. Failures roll back completely and return a generic error message with no SQL or database exposure.

---

## 2. API Endpoints

### 2.1 Get NGO Profile
- **Endpoint**: `GET /api/ngo/profile`
- **Access**: Authenticated Verified NGO (`role="ngo"`, `status="verified"`)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  ```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "NGO profile retrieved successfully.",
  "profile": {
    "user_id": 4,
    "email": "contact@foodrelief.org",
    "full_name": "Dr. Sarah Connor",
    "phone": "9876543220",
    "role": "ngo",
    "status": "verified",
    "ngo_name": "Feed The Hungry Foundation",
    "registration_number": "REG-HOPE-2026-KA",
    "contact_person": "Sarah Connor",
    "organization_phone": "080-44556677",
    "operational_address": "12 Hope Street, Indiranagar",
    "city": "Bengaluru",
    "pincode": "560038",
    "beneficiary_capacity": 600,
    "created_at": "2026-11-24T12:00:00",
    "updated_at": "2026-11-24T12:00:00"
  },
  "data": { ... },
  "user": {
    "id": 4,
    "email": "contact@foodrelief.org",
    "full_name": "Dr. Sarah Connor",
    "phone": "9876543220",
    "role": "ngo",
    "status": "verified",
    "created_at": "2026-11-24T12:00:00",
    "updated_at": "2026-11-24T12:00:00"
  }
}
```

---

### 2.2 Update NGO Profile
- **Endpoint**: `PUT /api/ngo/profile`
- **Access**: Authenticated Verified NGO (`role="ngo"`, `status="verified"`)
- **Headers**:
  ```http
  Authorization: Bearer <access_token>
  Content-Type: application/json
  ```

#### Request Payload
```json
{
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
```

#### Updatable Fields & Validation Rules
| Field | Type | Required | Constraints / Validation | Target Record |
|---|---|---|---|---|
| `full_name` | string | No | 1 - 150 chars, non-empty | `User.full_name` |
| `phone` | string | No | 5 - 20 chars, non-empty | `User.phone` (and `NgoProfile.phone` if org phone omitted) |
| `ngo_name` | string | No | 2 - 255 chars, non-empty | `NgoProfile.ngo_name` |
| `registration_number` | string | No | 2 - 100 chars, non-empty | `NgoProfile.registration_number` |
| `contact_person` | string | No | 2 - 150 chars, non-empty | `NgoProfile.contact_person` |
| `organization_phone` | string | No | 5 - 20 chars, non-empty | `NgoProfile.phone` |
| `operational_address` | string | No | Min 3 chars, non-empty | `NgoProfile.operational_address` |
| `city` | string | No | 2 - 100 chars, non-empty | `NgoProfile.city` |
| `pincode` | string | No | 3 - 20 chars, non-empty | `NgoProfile.pincode` |
| `beneficiary_capacity` | integer | No | Positive integer (`>= 1`) | `NgoProfile.beneficiary_capacity` |

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "NGO profile updated successfully.",
  "profile": {
    "user_id": 4,
    "email": "contact@foodrelief.org",
    "full_name": "Dr. Sarah Connor PhD",
    "phone": "9876549999",
    "role": "ngo",
    "status": "verified",
    "ngo_name": "Hope International Foundation",
    "registration_number": "REG-HOPE-GLOBAL-2026",
    "contact_person": "Sarah C.",
    "organization_phone": "080-88990011",
    "operational_address": "88 Koramangala 4th Block",
    "city": "Bengaluru",
    "pincode": "560034",
    "beneficiary_capacity": 850,
    "created_at": "2026-11-24T12:00:00",
    "updated_at": "2026-11-24T12:30:00"
  },
  "data": { ... },
  "user": { ... }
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
    "beneficiary_capacity": [
      "Beneficiary capacity must be a positive integer."
    ],
    "ngo_name": [
      "Field cannot be empty or contain only whitespace."
    ]
  }
}
```

### Unexpected/Protected Field Rejection (`400 Bad Request`)
```json
{
  "status": "error",
  "message": "Validation failed.",
  "errors": {
    "role": [
      "Unknown field."
    ]
  }
}
```

---

## 4. Test Suite Coverage

The NGO profile module is covered by 15 dedicated integration tests in `backend/tests/test_ngo.py`:

| # | Test Function Name | Tested Scenario | Result |
|---|---|---|---|
| 1 | `test_verified_ngo_can_retrieve_profile` | Verified NGO retrieves full profile payload | **PASSED** |
| 2 | `test_verified_ngo_can_update_profile` | Verified NGO updates attributes and verifies live DB persistence | **PASSED** |
| 3 | `test_pending_ngo_cannot_access_profile_management` | Pending NGO blocked from GET & PUT with 403 | **PASSED** |
| 4 | `test_suspended_ngo_cannot_access_profile_management` | Suspended NGO blocked from GET & PUT with 403 | **PASSED** |
| 5 | `test_donor_cannot_access_ngo_profile_endpoints` | Donor account blocked from NGO endpoints with 403 | **PASSED** |
| 6 | `test_missing_jwt_returns_401` | Missing Authorization header returns 401 | **PASSED** |
| 7 | `test_empty_required_fields_are_rejected` | Empty/whitespace strings and empty payload rejected with 400 | **PASSED** |
| 8 | `test_invalid_beneficiary_capacity_is_rejected` | Non-integer beneficiary capacity rejected with 400 | **PASSED** |
| 9 | `test_negative_beneficiary_capacity_is_rejected` | Negative and zero beneficiary capacity rejected with 400 | **PASSED** |
| 10 | `test_ngo_cannot_change_role_or_status` | Submitting `role` or `status` rejected with 400; DB values untouched | **PASSED** |
| 11 | `test_ngo_cannot_change_email_or_password` | Submitting `email`, `password`, or `password_hash` rejected with 400; DB values untouched | **PASSED** |
| 12 | `test_unexpected_fields_are_rejected` | Submitting arbitrary fields rejected with 400 via `unknown=RAISE` | **PASSED** |
| 13 | `test_database_update_failure_rolls_back_safely` | Commit failure triggers transaction rollback without SQL leakage | **PASSED** |
| 14 | `test_password_hash_is_never_returned` | Confirms `password_hash` is never exposed in GET or PUT responses | **PASSED** |
| 15 | `test_ngo_cannot_access_another_ngos_profile` | Verified endpoint operates strictly on caller's profile and isolates peer NGOs | **PASSED** |

---

## 5. Verification Summary
- Complete test suite passes: **83 total tests** (30 Phase 3 + 14 Phase 4A + 24 Phase 4B + 15 Phase 5A) in 29.34s.
- `foodbridge_db` primary database row counts remained completely untouched.
