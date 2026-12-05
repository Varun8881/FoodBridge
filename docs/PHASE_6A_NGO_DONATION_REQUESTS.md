# FoodBridge – Phase 6A NGO Donation Request API Documentation

**Module**: NGO Donation Request Management  
**API Prefix**: `/api/ngo/donation-requests`  
**Target Root**: `E:\FoodBridge`  
**Authorization**: JWT Bearer Token (`flask-jwt-extended`) + Live MySQL Database Verification  
**Database**: MySQL 8.0 (`foodbridge_db`) | Test DB: `foodbridge_test_db`  

---

## 1. Overview & Architecture

Phase 6A implements NGO-side donation request management, allowing verified Non-Governmental Organizations (shelters, food banks, charities, relief trusts) to submit, browse, inspect, and cancel requests for surplus food donations listed by verified donors.

This module resides under the dedicated route prefix `/api/ngo/donation-requests`, maintaining strict separation from donor listing endpoints (`/api/food-listings`) and NGO browsing endpoints (`/api/ngo/food-listings`).

```mermaid
flowchart TD
    A["Verified NGO Client"] -->|"POST /api/ngo/donation-requests"| B["JWT Auth & Role Check"]
    B --> C["Live User Status Verification (MySQL)"]
    C --> D["Marshmallow Schema Validation (unknown=RAISE)"]
    D --> E["Active Availability & Bounds Check"]
    E --> F["Duplicate Active Request Check"]
    F --> G["Create DonationRequest (status='pending')"]
    G --> H["Return 201 Created (Stock Unchanged)"]
```

---

## 2. Core Business Rules & Invariants

1. **Authentication & Identity Derivation**:
   - Identity is derived strictly from the verified JWT identity (`sub` claim matched to live `users` table).
   - Attempts to supply `ngo_id` in the request body are strictly rejected with `HTTP 400 Bad Request` via Marshmallow schema enforcement (`unknown = RAISE`).
   - Only users with `role = 'ngo'` and `status = 'verified'` are permitted to access these endpoints. Donors and Admins receive `403 Forbidden`. Pending or suspended NGOs receive `403 Forbidden`.

2. **Listing Availability Verification**:
   - The requested food listing must exist and have status `'available'` or `'partially_claimed'`.
   - Listings with status `'fully_claimed'`, `'expired'`, or `'cancelled'` are rejected with `HTTP 400 Bad Request`.
   - The listing must have `available_quantity > 0`.
   - The listing's `pickup_deadline` and `expiry_time` must both be strictly in the future relative to UTC `datetime.now(timezone.utc)`.

3. **Quantity Boundaries**:
   - `requested_quantity` must be greater than zero (`> 0.00`).
   - `requested_quantity` must not exceed the current `listing.available_quantity`.
   - If `requested_quantity > listing.available_quantity`, the request is rejected with `HTTP 400 Bad Request`.

4. **Stock Decoupling Invariant (Pending Requests Do Not Reserve Stock)**:
   - When a pending request is created, **`FoodListing.available_quantity` is NOT decremented**, and **`FoodListing.status` is NOT modified**.
   - Stock deduction and listing status updates are strictly deferred to Phase 6B (Donor Approval Phase), where atomic concurrency checks and stock reservations will be performed.

5. **Duplicate Active Request Prevention Policy**:
   - An NGO cannot maintain concurrent duplicate active requests for the same food listing.
   - Active statuses are defined as `'pending'` or `'approved'`.
   - If an active request exists for the tuple `(food_listing_id, ngo_id)`, subsequent requests return `HTTP 409 Conflict`.
   - If previous requests were `'cancelled'` or `'rejected'`, the NGO is permitted to submit a new request.

6. **Cancellation Rules**:
   - An NGO can only cancel its own requests.
   - An NGO can only cancel requests currently in `'pending'` status.
   - Attempts to cancel requests in `'approved'`, `'rejected'`, `'completed'`, or `'cancelled'` status return `HTTP 400 Bad Request`.
   - Cancelling a pending request does not alter `listing.available_quantity` (as stock was never decremented).

7. **Privacy & Information Suppression**:
   - Request serialization exposes listing title, category, quantities, unit, handling instructions, and donor organization name/city.
   - Exact street pickup address (`pickup_address`), donor personal phone numbers, user emails, and password hashes are **strictly excluded** from all API responses.

---

## 3. Request Status Lifecycle

The `donation_requests` table uses the canonical MySQL ENUM:
```sql
enum('pending', 'approved', 'rejected', 'cancelled', 'completed')
```

```mermaid
stateDiagram-v2
    [*] --> pending: NGO Submits Request (Phase 6A)
    pending --> cancelled: NGO Cancels Request (Phase 6A)
    pending --> approved: Donor Approves Request (Phase 6B)
    pending --> rejected: Donor Rejects Request (Phase 6B)
    approved --> completed: Food Handed Over via Pickup OTP (Phase 7)
    cancelled --> [*]
    rejected --> [*]
    completed --> [*]
```

---

## 4. API Endpoints Reference

### 4.1 POST `/api/ngo/donation-requests`

Submits a new food donation request for an available listing.

- **Headers**: `Authorization: Bearer <JWT>`
- **Content-Type**: `application/json`

#### Request Body:
```json
{
  "food_listing_id": 42,
  "requested_quantity": 25.0,
  "request_notes": "Urgent meals needed for women's shelter distribution tonight."
}
```

| Field | Type | Required | Description |
|---|---|---|---|
| `food_listing_id` | Integer | Yes | Positive integer referencing an active `food_listings.id`. |
| `requested_quantity` | Decimal / Float | Yes | Positive decimal (`> 0.00`) up to current `available_quantity`. |
| `request_notes` | String | No | Optional notes for the donor (max 500 characters). |

#### Response `201 Created`:
```json
{
  "status": "success",
  "message": "Donation request submitted successfully.",
  "donation_request": {
    "id": 108,
    "food_listing_id": 42,
    "ngo_id": 5,
    "requested_quantity": 25.0,
    "request_notes": "Urgent meals needed for women's shelter distribution tonight.",
    "status": "pending",
    "created_at": "2026-11-24T12:35:00",
    "updated_at": "2026-11-24T12:35:00",
    "listing_title": "Fresh Paneer Pulao & Raita",
    "listing_category": "cooked_meals",
    "listing_unit": "meals",
    "listing_status": "available",
    "listing_available_quantity": 50.0,
    "listing_total_quantity": 50.0,
    "listing_expiry_time": "2026-11-24T20:00:00",
    "listing_pickup_deadline": "2026-11-24T18:00:00",
    "donor_organization_name": "Grand Feast Caterers",
    "donor_organization_type": "caterer",
    "donor_city": "Bengaluru",
    "food_listing": {
      "id": 42,
      "title": "Fresh Paneer Pulao & Raita",
      "category": "cooked_meals",
      "unit": "meals",
      "status": "available",
      "total_quantity": 50.0,
      "available_quantity": 50.0,
      "prepared_at": "2026-11-24T10:00:00",
      "expiry_time": "2026-11-24T20:00:00",
      "pickup_deadline": "2026-11-24T18:00:00",
      "storage_handling_instructions": "Keep hot above 65C.",
      "donor_organization_name": "Grand Feast Caterers",
      "donor_organization_type": "caterer",
      "donor_city": "Bengaluru"
    }
  }
}
```

---

### 4.2 GET `/api/ngo/donation-requests`

Lists donation requests submitted exclusively by the authenticated NGO.

- **Headers**: `Authorization: Bearer <JWT>`
- **Query Parameters**:
  - `page` (optional integer, default `1`, min `1`)
  - `per_page` (optional integer, default `10`, range `1-50`)
  - `status` (optional string, one of `pending`, `approved`, `rejected`, `cancelled`, `completed`)

#### Response `200 OK`:
```json
{
  "status": "success",
  "donation_requests": [
    {
      "id": 108,
      "food_listing_id": 42,
      "ngo_id": 5,
      "requested_quantity": 25.0,
      "request_notes": "Urgent meals needed for night shelter.",
      "status": "pending",
      "created_at": "2026-11-24T12:35:00",
      "updated_at": "2026-11-24T12:35:00",
      "listing_title": "Fresh Paneer Pulao & Raita",
      "listing_category": "cooked_meals",
      "listing_unit": "meals",
      "listing_status": "available",
      "donor_organization_name": "Grand Feast Caterers",
      "donor_city": "Bengaluru"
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

### 4.3 GET `/api/ngo/donation-requests/<request_id>`

Retrieves a specific donation request belonging to the authenticated NGO.

- **Headers**: `Authorization: Bearer <JWT>`
- **Returns**: `200 OK` with serialized request object, or `404 Not Found` if nonexistent or owned by another NGO.

---

### 4.4 PATCH `/api/ngo/donation-requests/<request_id>/cancel`

Cancels a pending donation request submitted by the authenticated NGO.

- **Headers**: `Authorization: Bearer <JWT>`

#### Response `200 OK`:
```json
{
  "status": "success",
  "message": "Donation request cancelled successfully.",
  "donation_request": {
    "id": 108,
    "food_listing_id": 42,
    "ngo_id": 5,
    "requested_quantity": 25.0,
    "status": "cancelled",
    "updated_at": "2026-11-24T12:40:00"
  }
}
```

---

## 5. Error Responses Reference

| Status Code | Scenario | Sample Response |
|---|---|---|
| `400 Bad Request` | Unknown / Protected field in body | `{"status": "error", "message": "Validation failed.", "errors": {"ngo_id": ["Unknown field."]}}` |
| `400 Bad Request` | Quantity `<= 0` or exceeds available | `{"status": "error", "message": "Requested quantity (60.0) exceeds available quantity (50.0 meals)."}` |
| `400 Bad Request` | Listing expired or past deadline | `{"status": "error", "message": "Food listing has already expired."}` |
| `400 Bad Request` | Cancelling non-pending request | `{"status": "error", "message": "Only pending requests can be cancelled. Current request status is 'approved'."}` |
| `401 Unauthorized` | Missing / Invalid / Expired JWT | `{"status": "error", "message": "Token has expired"}` |
| `403 Forbidden` | Donor or Pending/Suspended NGO | `{"status": "error", "message": "Access forbidden: Requires verified account status."}` |
| `404 Not Found` | Listing or Request not found / foreign NGO | `{"status": "error", "message": "Donation request not found."}` |
| `409 Conflict` | Duplicate active request (`pending`/`approved`) | `{"status": "error", "message": "You already have an active donation request for this food listing with status 'pending'."}` |
| `500 Server Error` | Database transaction error | `{"status": "error", "message": "Failed to create donation request due to an internal server error. Please try again later."}` |

---

## 6. Concurrency Serialization & Hardening Strategy

### 6.1 Architecture of the Concurrency Solution
To prevent race conditions where simultaneous duplicate requests from the same NGO for the same listing could pass application-level duplicate checks, a multi-tier transaction locking strategy is implemented:

1. **Transaction Boundary & Initial Commit**:
   - Initial read queries (JWT authentication verification via `_get_current_authenticated_user()` and listing lookup via `db.session.get(FoodListing, ...)`) participate in an initial transaction that begins upon the first database statement.
   - Calling `db.session.commit()` explicitly commits and terminates this read-only phase, establishing a clean boundary for the subsequent state-modifying phase.

2. **NGO-Level Pessimistic Row Lock & Live Authorization Revalidation**:
   - Inside the state-modifying transaction, an exclusive pessimistic row lock is acquired on the authenticated NGO's `User` record in MySQL InnoDB and assigned to `locked_user`:
     ```python
     locked_user = db.session.scalar(
         db.select(User).where(User.id == user.id).with_for_update()
     )
     ```
   - **User Existence Check**: If `locked_user is None` (e.g. account deleted between initial authentication and transaction start), the transaction calls `db.session.rollback()` and aborts with `HTTP 401 Unauthorized` ("User account no longer exists.").
   - **Live In-Transaction Revalidation**: Role and status are revalidated directly against the locked row:
     ```python
     if locked_user.role != "ngo" or locked_user.status != "verified":
         db.session.rollback()
         return jsonify({
             "status": "error",
             "message": "Access forbidden: Account is not authorized for verified NGO operations."
         }), 403
     ```
     This eliminates Time-Of-Check to Time-Of-Use (TOCTOU) authorization vulnerabilities if an account is suspended or role-modified between decorator checks and transaction execution.
   - This serializes request-creation operations for the same NGO. Any concurrent duplicate request from the same NGO must wait until the active request transaction terminates via `commit()` or `rollback()`.

3. **Current/Locking Read for Duplicate Detection**:
   - Under MySQL InnoDB's default `REPEATABLE READ` transaction isolation level, a transaction that waits for a lock may have established its point-in-time Read View snapshot prior to the preceding transaction committing.
   - A non-locking `SELECT` would read from that snapshot and fail to observe the newly committed donation request.
   - To ensure visibility of recently committed requests, the duplicate check performs a locking/current read using `.with_for_update()`:
     ```python
     existing_active = db.session.scalar(
         db.select(DonationRequest)
         .where(
             DonationRequest.ngo_id == user.id,
             DonationRequest.food_listing_id == food_listing_id,
             DonationRequest.status.in_(["pending", "approved"])
         )
         .with_for_update()
     )
     ```
   - Locking reads in InnoDB perform a **current read**, reading the latest committed database state directly from the table, ensuring that any request committed while waiting for the `User` lock is visible.
   - If an active request (`pending` or `approved`) is found, the transaction calls `db.session.rollback()` and returns `HTTP 409 Conflict`.
   - If no active request exists (or if prior requests were `cancelled` or `rejected`), request creation proceeds and commits with `HTTP 201 Created`.

### 6.2 Index Definitions & Concurrency Considerations
The `donation_requests` table has the following index structure defined in MySQL:
- `PRIMARY KEY (id)`
- `KEY idx_request_status (status)`
- `KEY idx_request_listing (food_listing_id)`
- `KEY idx_request_ngo (ngo_id)`

**Locking and Concurrency Analysis:**
- There is no composite index on `(ngo_id, food_listing_id)` in the existing database schema.
- Because the duplicate query filters on `ngo_id`, `food_listing_id`, and `status`, MySQL's query optimizer evaluates available single-column indexes based on cardinality and query statistics.
- Under MySQL `REPEATABLE READ`, if the optimizer chooses `idx_request_listing`, InnoDB acquires next-key locks (including gap locks) on the `food_listing_id` index range when no matching row exists. Under simultaneous requests from different NGOs for the same listing, overlapping gap locks can occur, which may lead to lock contention or potential deadlocks (MySQL Error 1213) during concurrent inserts.
- If the optimizer chooses `idx_request_ngo`, locks are acquired on the `ngo_id` index range.
- Without execution-plan evidence (`EXPLAIN`) or a composite index, query plan selection cannot be guaranteed statically. Therefore, the locking behavior and absence of deadlocks under high-concurrency cross-NGO workloads must be empirically verified through real MySQL concurrency testing.

### 6.3 Concurrency Test Cases for Verification
The test suite in `backend/tests/test_ngo_donation_requests.py` defines the following concurrency test cases:
- `test_concurrent_duplicate_requests_same_ngo_are_serialized`: Dispatches two simultaneous requests from the same NGO for the same listing. Target assertions: status codes `[201, 409]`, with exactly 1 active request in the database.
- `test_concurrent_requests_different_ngos_both_succeed`: Dispatches simultaneous requests from two distinct NGOs for the same listing. Target assertions: both `201`, both requests created independently without deadlock.
- `test_duplicate_pending_request_is_rejected`: Sequential verification of duplicate rejection (409).
- `test_duplicate_approved_request_is_rejected`: Pre-existing approved request prevents new request (409).
- `test_rejected_or_cancelled_previous_request_permits_new_request`: Rejection/cancellation history permits new submission (201).
- `test_pending_request_does_not_decrement_available_quantity`: Stock remains unchanged upon submission.
*(Note: Per instructions, these tests have been statically reviewed and are documented for execution upon approval).*

---

## 7. Future Phase Dependencies (Phase 6B Preview)

- **Donor Review & Approval**: Phase 6B will introduce endpoints for donors to review pending requests (`/api/donor/donation-requests`), accept or reject them.
- **Stock Reservation & Atomic Concurrency**: In Phase 6B, upon donor approval, a database transaction with `SELECT ... FOR UPDATE` will decrement `available_quantity` and update listing status to `'partially_claimed'` or `'fully_claimed'`.
