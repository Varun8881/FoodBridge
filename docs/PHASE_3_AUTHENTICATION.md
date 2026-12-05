# FoodBridge – Phase 3 Backend Authentication Module Documentation

**Module**: Authentication & Access Control  
**Backend Framework**: Python Flask  
**Authentication Standard**: JSON Web Token (JWT) via `Flask-JWT-Extended`  
**Password Encryption**: `werkzeug.security` (PBKDF2 with SHA-256)  
**Database**: MySQL 8.0 (`foodbridge_db`)  

---

## 1. Authentication Architecture & Security Principles

1. **Decoupled Roles**:
   - `donor`: Restaurants, hotels, bakeries, supermarkets, caterers, or individuals posting surplus food.
   - `ngo`: Verified charities, food banks, and shelters requesting and redistributing food.
   - `admin`: Platform governance and user verification authorities.
2. **Strict Public Registration**:
   - Only `donor` and `ngo` accounts can be registered through public API routes.
   - Public admin registration is prohibited at both the schema level (Marshmallow validation) and route logic.
3. **Live Database Authorization Checks (SEC-01)**:
   - Token claims (`role`, `status`) provide initial context, but authorization decorators (`@role_required`, `@verified_required`) dynamically query the live MySQL database on every request using `db.session.get(User, user_id)` and refresh state.
   - If an account is suspended or rejected in the database after token issuance, subsequent attempts to access `@verified_required` routes are instantly rejected with HTTP 403.
   - If an account role is changed or revoked in the database, subsequent access to `@role_required` routes is blocked with HTTP 403 immediately without waiting for token expiration.
4. **Account Verification Lifecycle**:
   - All newly registered accounts enter with status `pending`.
   - Pending, rejected, and suspended accounts may log in to query `/api/auth/me` and inspect their account status.
   - Sensitive operational endpoints are guarded by `@verified_required`, restricting access exclusively to `verified` accounts.
5. **Token Identity & Secrets (SEC-03)**:
   - JWT tokens include the user ID as string identity (`sub`).
   - Production environments strictly mandate `JWT_SECRET_KEY` in environment variables; fallback secrets are rejected at application startup.
   - Expiration defaults to 24 hours (`JWT_ACCESS_TOKEN_EXPIRES_HOURS=24`).
6. **Data Protection & Sanitization (SEC-02)**:
   - Passwords enforce a minimum length of 8 characters and are salted/hashed using PBKDF2 before database writes.
   - Internal database exception details and SQL tracebacks are suppressed from API responses and logged securely on the backend.
   - Model `to_dict()` methods explicitly omit `password_hash` and `pickup_otp_hash`.
7. **Test Database Isolation (SEC-05)**:
   - Test suites execute against `foodbridge_test_db`, leaving the primary `foodbridge_db` completely untouched and isolated.

---

## 2. API Endpoints

### 2.1 Register Donor
- **Endpoint**: `POST /api/auth/register/donor`
- **Access**: Public
- **Content-Type**: `application/json`

#### Request Payload
```json
{
  "email": "donor@example.com",
  "password": "SecurePassword123!",
  "full_name": "Chef Marcus",
  "phone": "+91 9876543210",
  "organization_name": "Marcus Gourmet Kitchen",
  "org_type": "restaurant",
  "contact_person": "Marcus Vance",
  "address": "124 Indiranagar 100ft Road",
  "city": "Bengaluru",
  "pincode": "560038",
  "fssai_license_no": "11223344556677"
}
```

#### Valid `org_type` ENUM Values
`restaurant`, `hotel`, `bakery`, `banquet`, `caterer`, `supermarket`, `individual`, `other`

#### Success Response (`201 Created`)
```json
{
  "status": "success",
  "message": "Donor registered successfully. Your account is currently pending verification.",
  "access_token": "eyJhbGciOi...",
  "user": {
    "id": 3,
    "email": "donor@example.com",
    "full_name": "Marcus Vance",
    "phone": "+91 9876543210",
    "role": "donor",
    "status": "pending",
    "created_at": "2026-11-24T11:45:00",
    "updated_at": "2026-11-24T11:45:00"
  },
  "profile": {
    "id": 2,
    "user_id": 3,
    "organization_name": "Marcus Gourmet Kitchen",
    "org_type": "restaurant",
    "contact_person": "Marcus Vance",
    "phone": "+91 9876543210",
    "address": "124 Indiranagar 100ft Road",
    "city": "Bengaluru",
    "pincode": "560038",
    "fssai_license_no": "11223344556677",
    "created_at": "2026-11-24T11:45:00",
    "updated_at": "2026-11-24T11:45:00"
  }
}
```

---

### 2.2 Register NGO
- **Endpoint**: `POST /api/auth/register/ngo`
- **Access**: Public
- **Content-Type**: `application/json`

#### Request Payload
```json
{
  "email": "contact@foodforalltrust.org",
  "password": "NgoPassword2026!",
  "full_name": "Dr. Sarah Khan",
  "phone": "+91 9876543222",
  "ngo_name": "Food For All Trust",
  "registration_number": "TRUST-KA-2024-5511",
  "contact_person": "Dr. Sarah Khan",
  "operational_address": "88 Hope Colony",
  "city": "Bengaluru",
  "pincode": "560047",
  "beneficiary_capacity": 450
}
```

#### Success Response (`201 Created`)
```json
{
  "status": "success",
  "message": "NGO registered successfully. Your account is currently pending verification.",
  "access_token": "eyJhbGciOi...",
  "user": {
    "id": 4,
    "email": "contact@foodforalltrust.org",
    "full_name": "Dr. Sarah Khan",
    "phone": "+91 9876543222",
    "role": "ngo",
    "status": "pending",
    "created_at": "2026-11-24T11:46:00",
    "updated_at": "2026-11-24T11:46:00"
  },
  "profile": {
    "id": 2,
    "user_id": 4,
    "ngo_name": "Food For All Trust",
    "registration_number": "TRUST-KA-2024-5511",
    "contact_person": "Dr. Sarah Khan",
    "phone": "+91 9876543222",
    "operational_address": "88 Hope Colony",
    "city": "Bengaluru",
    "pincode": "560047",
    "beneficiary_capacity": 450,
    "created_at": "2026-11-24T11:46:00",
    "updated_at": "2026-11-24T11:46:00"
  }
}
```

---

### 2.3 User Login
- **Endpoint**: `POST /api/auth/login`
- **Access**: Public
- **Content-Type**: `application/json`

#### Request Payload
```json
{
  "email": "donor@example.com",
  "password": "SecurePassword123!"
}
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Login successful.",
  "access_token": "eyJhbGciOi...",
  "user": {
    "id": 3,
    "email": "donor@example.com",
    "full_name": "Marcus Vance",
    "phone": "+91 9876543210",
    "role": "donor",
    "status": "pending",
    "created_at": "2026-11-24T11:45:00",
    "updated_at": "2026-11-24T11:45:00"
  },
  "profile": {
    "id": 2,
    "organization_name": "Marcus Gourmet Kitchen",
    "org_type": "restaurant",
    "city": "Bengaluru"
  }
}
```

#### Error Response – Invalid Credentials (`401 Unauthorized`)
```json
{
  "status": "error",
  "message": "Invalid email or password."
}
```

---

### 2.4 Get Current User Profile (`/me`)
- **Endpoint**: `GET /api/auth/me`
- **Access**: Authenticated (`Bearer <access_token>`)

#### Headers
```http
Authorization: Bearer <access_token>
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "user": {
    "id": 3,
    "email": "donor@example.com",
    "full_name": "Marcus Vance",
    "phone": "+91 9876543210",
    "role": "donor",
    "status": "pending",
    "created_at": "2026-11-24T11:45:00",
    "updated_at": "2026-11-24T11:45:00"
  },
  "profile": {
    "id": 2,
    "user_id": 3,
    "organization_name": "Marcus Gourmet Kitchen",
    "org_type": "restaurant",
    "contact_person": "Marcus Vance",
    "city": "Bengaluru"
  }
}
```

---

## 3. Authorization Decorators & Usage

Available in `backend/app/utils/auth.py`:

```python
from app.utils.auth import jwt_required, role_required, verified_required

# Example 1: Any verified user
@app.route("/api/listings", methods=["GET"])
@verified_required
def get_available_listings():
    ...

# Example 2: Verified donor only
@app.route("/api/listings", methods=["POST"])
@role_required("donor")
@verified_required
def create_food_listing():
    ...

# Example 3: Verified NGO only
@app.route("/api/claims", methods=["POST"])
@role_required("ngo")
@verified_required
def request_food():
    ...

# Example 4: Admin only (verification not required, role checks identity)
@app.route("/api/admin/verify-user/<int:user_id>", methods=["POST"])
@role_required("admin")
def verify_user(user_id):
    ...
```
