# Phase 6B – Donor Donation Request Management API

## Overview

Phase 6B implements the **Donor Donation Request Management** endpoints, allowing a verified donor to view and act on donation requests submitted by NGOs against their food listings. It follows the same transaction boundary, pessimistic row-locking, and serialization conventions established in Phase 6A.

---

## New Files

| File | Purpose |
|---|---|
| `backend/app/schemas/donor_donation_request_schemas.py` | Marshmallow schema for query parameter validation |
| `backend/app/routes/donor_donation_requests.py` | Blueprint with 4 donor-side donation request endpoints |

## Modified Files

| File | Change |
|---|---|
| `backend/app/__init__.py` | Imported and registered `donor_donation_requests_bp` at `/api/donor/donation-requests` |

---

## Endpoints

| Method | Path | Auth | Description |
|---|---|---|---|
| `GET` | `/api/donor/donation-requests` | `@role_required("donor")` + `@verified_required` | List all donation requests on the donor's food listings |
| `GET` | `/api/donor/donation-requests/<request_id>` | Same | View a single donation request on a donor's listing |
| `PATCH` | `/api/donor/donation-requests/<request_id>/approve` | Same | Approve a pending donation request |
| `PATCH` | `/api/donor/donation-requests/<request_id>/reject` | Same | Reject a pending donation request |

---

## Request / Response Reference

### GET `/api/donor/donation-requests`

**Query Parameters**

| Parameter | Type | Default | Constraints |
|---|---|---|---|
| `page` | integer | `1` | ≥ 1 |
| `per_page` | integer | `10` | 1–50 |
| `status` | string | _(none)_ | One of `pending`, `approved`, `rejected`, `cancelled`, `completed` |
| `food_listing_id` | integer | _(none)_ | ≥ 1 |

**Success Response – 200**

```json
{
  "status": "success",
  "donation_requests": [
    {
      "id": 42,
      "food_listing_id": 10,
      "ngo_id": 7,
      "requested_quantity": 5.0,
      "request_notes": "For weekly distribution",
      "status": "pending",
      "created_at": "2025-11-20T14:00:00",
      "updated_at": null,
      "listing_title": "Biryani",
      "listing_category": "Cooked Food",
      "listing_unit": "kg",
      "listing_status": "available",
      "listing_available_quantity": 20.0,
      "listing_total_quantity": 20.0,
      "listing_expiry_time": "2025-11-21T12:00:00",
      "listing_pickup_deadline": "2025-11-21T10:00:00",
      "ngo_organization_name": "Care NGO",
      "ngo_organization_type": "non_profit",
      "ngo_city": "Mumbai",
      "food_listing": { "...": "..." }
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

### GET `/api/donor/donation-requests/<request_id>`

**Success Response – 200**

```json
{
  "status": "success",
  "donation_request": { "...": "..." }
}
```

**Error – 404**: Request not found or not on a listing owned by the donor.

---

### PATCH `/api/donor/donation-requests/<request_id>/approve`

No request body required.

**Success Response – 200**

```json
{
  "status": "success",
  "message": "Donation request approved successfully.",
  "donation_request": { "...": "..." }
}
```

---

### PATCH `/api/donor/donation-requests/<request_id>/reject`

No request body required.

**Success Response – 200**

```json
{
  "status": "success",
  "message": "Donation request rejected successfully.",
  "donation_request": { "...": "..." }
}
```

---

## Authorization Rules

1. All endpoints require a valid JWT (`Bearer` token in `Authorization` header).
2. The authenticated user must have `role = "donor"` and `status = "verified"` in the live MySQL database (checked via `@role_required("donor")` and `@verified_required`).
3. For every read and write endpoint, ownership is verified: `food_listing.donor_id == authenticated_user.id`.
4. If a request does not exist **or** does not belong to the donor's listing, the response is always HTTP **404** (not 403) to prevent information leakage.

---

## Approval Business Logic

### Quantity Deduction

| Condition | Action |
|---|---|
| `available_quantity - requested_quantity == 0` | `listing.status → "fully_claimed"` |
| `available_quantity - requested_quantity > 0` | `listing.status → "partially_claimed"` |

### Pre-conditions for Approval

The following are checked **inside the locked transaction** (after acquiring `SELECT … FOR UPDATE` on both listing and request):

- `locked_request.status == "pending"` — only pending requests can be approved.
- `locked_listing.status in ("available", "partially_claimed")` — listing must still be open.
- `locked_listing.available_quantity > 0` — listing must still have stock.
- `locked_request.requested_quantity <= locked_listing.available_quantity` — no over-allocation.

---

## Status Transitions

### For `donation_request.status`

| From | Action | To |
|---|---|---|
| `pending` | Donor approves | `approved` |
| `pending` | Donor rejects | `rejected` |
| `pending` | NGO cancels (Phase 6A) | `cancelled` |

> **Note:** `completed` is a future terminal state (e.g., after pickup confirmation in Phase 7).

### For `food_listing.status`

| Trigger | Resulting Status |
|---|---|
| Approval; `available_quantity` drops to 0 | `fully_claimed` |
| Approval; `available_quantity` > 0 | `partially_claimed` |
| Rejection | No change |

---

## Transaction and Row-Locking Architecture

### Approve endpoint

```
1. db.session.commit()         → Close read transaction; start fresh locking transaction
2. SELECT FoodListing FOR UPDATE   → Serializes concurrent approvals on the same listing
3. SELECT DonationRequest FOR UPDATE → Prevents concurrent double-approval of same request
4. SELECT User FOR UPDATE          → Live auth revalidation inside locked transaction
5. Business checks (re-verify inside lock)
6. Apply quantity deduction + status updates
7. INSERT Notification
8. db.session.commit()         → Persist all changes atomically
```

### Reject endpoint

```
1. db.session.commit()         → Close read transaction; start fresh locking transaction
2. SELECT User FOR UPDATE          → Live auth revalidation
3. SELECT DonationRequest FOR UPDATE → Prevents concurrent double-action
4. Business checks (re-verify inside lock)
5. Apply status update (no quantity change)
6. INSERT Notification
7. db.session.commit()
```

> **Why `FOR UPDATE` on the User row?**  
> Prevents a TOCTOU race where the user's role or status is changed concurrently between the decorator check and the commit. This mirrors the Phase 6A hardening pattern.

---

## Notifications

| Event | Recipient | Title | Type |
|---|---|---|---|
| Request approved | NGO (`ngo_id`) | `"Donation Request Approved"` | `"donation_request"` |
| Request rejected | NGO (`ngo_id`) | `"Donation Request Rejected"` | `"donation_request"` |

---

## Error Responses

| HTTP Code | Condition |
|---|---|
| `400` | Invalid query parameters |
| `401` | Missing/invalid JWT or user no longer exists |
| `403` | Role or status mismatch (not a verified donor) |
| `404` | Donation request not found or not owned by donor |
| `409` | Request is not `pending`; listing is not in an approvable state; insufficient quantity |
| `500` | Unexpected server error |

---

## Security and Privacy

- Exact pickup addresses from food listings are **not** exposed in the NGO-facing serialization (Phase 6A) or donor-facing serialization.
- Donor and NGO phone numbers, password hashes, and credentials are never serialized.
- Ownership checks always precede data access; failed ownership returns `404` to prevent enumeration.
- Live database checks inside locked transactions prevent TOCTOU vulnerabilities.

---

## Design Decisions

1. **No request body for PATCH approve/reject** — the action is encoded entirely in the URL path segment (`/approve`, `/reject`), keeping the API surface minimal and unambiguous.
2. **Donor-side `FOR UPDATE` on listing and request in approve** — protects against two simultaneous approve calls for the same request depleting more stock than available.
3. **No listing lock for reject** — rejection does not modify quantities, so only the request row lock is required, reducing lock contention.
4. **Preliminary checks before commit** — fast validation (existence, ownership, status) happens before the `db.session.commit()` boundary to avoid acquiring locks for clearly invalid requests.
5. **`food_listing_id` filter on list endpoint** — allows the donor's UI to show requests for a specific listing without an additional join endpoint.
6. **NGO info in donor serializer** — includes organization name, type, and city only; no contact details or identifiers beyond `ngo_id`.
