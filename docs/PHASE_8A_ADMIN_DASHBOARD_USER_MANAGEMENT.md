# Phase 8A – Admin Dashboard and User Management API

## Overview

Phase 8A implements the **Admin Dashboard and User Management API** for the FoodBridge platform. It equips platform administrators with centralized oversight capabilities, aggregate platform performance metrics, paginated user directory access with multi-attribute filtering, account verification/rejection workflows, suspension management, and immutable audit logging.

---

## Files Created and Modified

| File | Status | Description |
|---|---|---|
| `backend/app/schemas/admin_schemas.py` | **Created** | Marshmallow schemas for validating user query filters and status action payloads (reason/notes). |
| `backend/app/routes/admin.py` | **Created** | Route handlers implementing the dashboard metrics and 6 user management endpoints mounted at `/api/admin`. |
| `backend/app/__init__.py` | **Modified** | Imported and registered `admin_bp` with `url_prefix="/api/admin"`. |
| `docs/PHASE_8A_ADMIN_DASHBOARD_USER_MANAGEMENT.md` | **Created** | Comprehensive architectural and API documentation for Phase 8A. |

---

## Endpoints Summary

All admin endpoints require an authenticated user possessing the `admin` role and `verified` account status checked against live MySQL database records.

| HTTP Method | Path | Description |
|---|---|---|
| `GET` | `/api/admin/dashboard` | Returns platform summary metrics via SQL aggregate queries. |
| `GET` | `/api/admin/users` | Lists users with pagination, role/status filtering, and keyword search. |
| `GET` | `/api/admin/users/<user_id>` | Retrieves comprehensive user and donor/NGO profile details. |
| `PATCH` | `/api/admin/users/<user_id>/verify` | Verifies an eligible pending donor or NGO account. |
| `PATCH` | `/api/admin/users/<user_id>/reject` | Rejects an eligible pending donor or NGO account with optional reason. |
| `PATCH` | `/api/admin/users/<user_id>/suspend` | Suspends an active user account with optional reason. |
| `PATCH` | `/api/admin/users/<user_id>/reactivate` | Reactivates a suspended user account back to verified status. |

---

## Endpoint Details

### 1. Dashboard Statistics

**`GET /api/admin/dashboard`**

Executes database-side SQL aggregate calculations (`COUNT`) to compute summary metrics without loading raw entities into memory.

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "dashboard": {
    "total_users": 150,
    "total_donors": 85,
    "total_ngos": 63,
    "pending_donor_accounts": 12,
    "pending_ngo_accounts": 8,
    "verified_users": 120,
    "rejected_users": 5,
    "suspended_users": 3,
    "total_food_listings": 340,
    "active_food_listings": 42,
    "total_donation_requests": 510,
    "pending_donation_requests": 14,
    "completed_pickups": 420
  }
}
```

---

### 2. User Directory

**`GET /api/admin/users`**

Returns a paginated list of users ordered newest first (`created_at DESC, id DESC`).

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `page` | Integer | No | `1` | Page number (min: 1). |
| `per_page` | Integer | No | `10` | Users per page (min: 1, max: 50). |
| `role` | String | No | None | Filter by role: `donor`, `ngo`, `admin`. |
| `status` | String | No | None | Filter by status: `pending`, `verified`, `rejected`, `suspended`. |
| `search` | String | No | None | Case-insensitive substring match against `email` or `full_name`. |

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "users": [
    {
      "id": 12,
      "email": "contact@mumbaicorps.org",
      "full_name": "Mumbai Relief Trust",
      "phone": "+919876543210",
      "role": "ngo",
      "status": "pending",
      "organization_name": "Mumbai Relief Trust",
      "city": "Mumbai",
      "created_at": "2026-11-24T10:00:00",
      "updated_at": "2026-11-24T10:00:00"
    }
  ],
  "pagination": {
    "page": 1,
    "per_page": 10,
    "total_items": 1,
    "total_pages": 1,
    "has_next": false,
    "has_prev": false
  }
}
```

---

### 3. User Details View

**`GET /api/admin/users/<user_id>`**

Retrieves user profile details including associated `DonorProfile` or `NgoProfile` records. Strictly omits `password_hash`.

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "user": {
    "id": 12,
    "email": "contact@mumbaicorps.org",
    "full_name": "Mumbai Relief Trust",
    "phone": "+919876543210",
    "role": "ngo",
    "status": "pending",
    "organization_name": "Mumbai Relief Trust",
    "city": "Mumbai",
    "created_at": "2026-11-24T10:00:00",
    "updated_at": "2026-11-24T10:00:00",
    "ngo_profile": {
      "id": 4,
      "user_id": 12,
      "ngo_name": "Mumbai Relief Trust",
      "registration_number": "REG-12345",
      "contact_person": "Priya Sharma",
      "phone": "+919876543210",
      "operational_address": "42 Marine Drive, Nariman Point",
      "city": "Mumbai",
      "pincode": "400021",
      "beneficiary_capacity": 500,
      "created_at": "2026-11-24T10:00:00",
      "updated_at": "2026-11-24T10:00:00"
    }
  }
}
```

---

### 4. Account Lifecycle Actions

#### A. Verify Account (`PATCH /api/admin/users/<user_id>/verify`)
- **Allowed Roles:** `donor`, `ngo`.
- **Pre-condition:** `status == 'pending'`.
- **Post-condition:** `status = 'verified'`.
- **Audit Action:** `USER_VERIFIED`.

#### B. Reject Account (`PATCH /api/admin/users/<user_id>/reject`)
- **Allowed Roles:** `donor`, `ngo`.
- **Pre-condition:** `status == 'pending'`.
- **Post-condition:** `status = 'rejected'`.
- **Request Body (optional):** `{"reason": "Incomplete registration documentation"}`.
- **Audit Action:** `USER_REJECTED` (with reason in details).

#### C. Suspend Account (`PATCH /api/admin/users/<user_id>/suspend`)
- **Allowed Roles:** `donor`, `ngo` (administrators cannot suspend other administrators).
- **Pre-condition:** `status != 'suspended'`.
- **Post-condition:** `status = 'suspended'`.
- **Request Body (optional):** `{"reason": "Repeated uncollected food listings"}`.
- **Audit Action:** `USER_SUSPENDED` (with reason and previous status in details).

#### D. Reactivate Account (`PATCH /api/admin/users/<user_id>/reactivate`)
- **Allowed Roles:** `donor`, `ngo`.
- **Pre-condition:** `status == 'suspended'`.
- **Post-condition:** `status = 'verified'`.
- **Request Body (optional):** `{"notes": "Account reactivated upon compliance review"}`.
- **Audit Action:** `USER_REACTIVATED`.

---

## State Transition Matrix

```
       [Registration]
             │
             ▼
        ┌─────────┐      Verify      ┌──────────┐
        │ pending │ ───────────────► │ verified │ ◄──┐
        └─────────┘                  └──────────┘    │
             │                             │         │
             │ Reject                      │ Suspend │ Reactivate
             ▼                             ▼         │
        ┌──────────┐                 ┌───────────┐   │
        │ rejected │                 │ suspended │ ──┘
        └──────────┘                 └───────────┘
```

| Current Status | Target Action | Result Status | Allowed? |
|---|---|---|---|
| `pending` | `verify` | `verified` | **Yes** |
| `pending` | `reject` | `rejected` | **Yes** |
| `pending` | `suspend` | `suspended` | **Yes** |
| `verified` | `suspend` | `suspended` | **Yes** |
| `suspended` | `reactivate` | `verified` | **Yes** |
| `verified` | `verify` | — | **No (409 Conflict)** |
| `rejected` | `verify` | — | **No (409 Conflict)** |
| `suspended` | `suspend` | — | **No (409 Conflict)** |
| `verified` | `reactivate` | — | **No (409 Conflict)** |

---

## Security Protections

1. **Live Database Verification:**
   - Authorization relies on live queries via `_get_current_authenticated_user()`.
   - Never trusts static token claims for role or status.
2. **Self-Modification Prevention:**
   - Administrators cannot verify, reject, suspend, or reactivate their own accounts (`user_id == admin_user.id` yields `403 Forbidden`).
3. **Privilege Escalation & Lockout Safeguards:**
   - Administrator accounts cannot be modified or suspended through these endpoints.
   - Public registration endpoints for administrators remain strictly prohibited.
4. **Data Isolation & Privacy:**
   - `password_hash` is completely excluded from user serializations.
5. **Concurrency Control:**
   - Status transitions acquire row-level locks via `SELECT ... FOR UPDATE` to avoid conflicting concurrent administrative updates.

---

## Audit Logging Architecture

Every lifecycle transition records an immutable row in the `audit_logs` table:

```json
{
  "user_id": 1,
  "action": "USER_SUSPENDED",
  "entity_name": "User",
  "entity_id": 12,
  "details": {
    "target_email": "donor@example.com",
    "target_role": "donor",
    "previous_status": "verified",
    "new_status": "suspended",
    "reason": "Repeated food safety non-compliance"
  },
  "ip_address": "192.168.1.100"
}
```

- Foreign key `user_id` links to the performing administrator (`ON DELETE SET NULL` preserves compliance records).
- `ip_address` captures client IPv4 or IPv6 (up to 45 characters).
