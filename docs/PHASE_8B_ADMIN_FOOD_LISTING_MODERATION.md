# Phase 8B – Admin Food Listing Moderation API

## Overview

Phase 8B implements the **Admin Food Listing Moderation API** for FoodBridge. It equips platform administrators with listing oversight, comprehensive directory filtering, detailed inspection of surplus food postings (including donor organization context), and moderation workflows to cancel non-compliant, unsafe, or obsolete listings while preserving complete audit trails and notifying donors.

---

## Files Created and Modified

| File | Status | Description |
|---|---|---|
| `backend/app/schemas/admin_schemas.py` | **Modified** | Added `AdminFoodListingQuerySchema` and `AdminModerateListingSchema`. |
| `backend/app/routes/admin.py` | **Modified** | Implemented `GET /food-listings`, `GET /food-listings/<id>`, and `PATCH /food-listings/<id>/moderate` under `/api/admin`. |
| `docs/PHASE_8B_ADMIN_FOOD_LISTING_MODERATION.md` | **Created** | Comprehensive architectural and API documentation for Phase 8B. |

---

## Endpoints Summary

All endpoints require an authenticated user possessing the `admin` role and `verified` account status checked live against MySQL database records.

| HTTP Method | Path | Description |
|---|---|---|
| `GET` | `/api/admin/food-listings` | Paginated listing directory with category/status filtering, title search, donor organization search, and city filtering. |
| `GET` | `/api/admin/food-listings/<listing_id>` | Detailed administrative view of a food listing including donor organization metadata. |
| `PATCH` | `/api/admin/food-listings/<listing_id>/moderate` | Moderates (cancels) an active food listing with optional explanation, logging an audit trail and notifying the donor. |

---

## Endpoint Details

### 1. Food Listing Directory

**`GET /api/admin/food-listings`**

Lists surplus food listings across the platform. Ordered newest first (`created_at DESC, id DESC`).

#### Query Parameters

| Parameter | Type | Required | Default | Description |
|---|---|---|---|---|
| `page` | Integer | No | `1` | Page number (min: 1). |
| `per_page` | Integer | No | `10` | Listings per page (min: 1, max: 50). |
| `status` | String | No | None | Filter by status: `available`, `partially_claimed`, `fully_claimed`, `expired`, `cancelled`. |
| `category` | String | No | None | Filter by category: `cooked_meals`, `raw_ingredients`, `packaged_food`, `baked_goods`, `fruits_vegetables`, `beverages`, `other`. |
| `search` | String | No | None | Substring search on listing title. |
| `organization_name` | String | No | None | Substring search on donor organization name. |
| `city` | String | No | None | Substring search on donor city. |

#### Request Example
```http
GET /api/admin/food-listings?status=available&category=cooked_meals&city=Mumbai HTTP/1.1
Host: localhost:5000
Authorization: Bearer <jwt_access_token>
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "food_listings": [
    {
      "id": 18,
      "title": "Vegetable Biryani - 50 Portions",
      "category": "cooked_meals",
      "total_quantity": 50.0,
      "available_quantity": 30.0,
      "unit": "meals",
      "prepared_at": "2026-11-24T12:00:00",
      "expiry_time": "2026-11-24T22:00:00",
      "pickup_deadline": "2026-11-24T20:00:00",
      "status": "available",
      "donor_organization_name": "Taj Banquet Hall",
      "donor_city": "Mumbai",
      "created_at": "2026-11-24T12:30:00"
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

### 2. Food Listing Details

**`GET /api/admin/food-listings/<listing_id>`**

Retrieves full listing details along with donor contact person, organization profile, and pickup address. Strictly suppresses passwords and authentication tokens.

#### Request Example
```http
GET /api/admin/food-listings/18 HTTP/1.1
Host: localhost:5000
Authorization: Bearer <jwt_access_token>
```

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "food_listing": {
    "id": 18,
    "donor_id": 4,
    "title": "Vegetable Biryani - 50 Portions",
    "category": "cooked_meals",
    "total_quantity": 50.0,
    "available_quantity": 30.0,
    "unit": "meals",
    "image_url": "https://storage.foodbridge.org/biryani.jpg",
    "prepared_at": "2026-11-24T12:00:00",
    "expiry_time": "2026-11-24T22:00:00",
    "pickup_deadline": "2026-11-24T20:00:00",
    "pickup_address": "Gate 3, Taj Banquet, Colaba, Mumbai",
    "storage_handling_instructions": "Store in insulated hot boxes above 65°C.",
    "status": "available",
    "donor_organization_name": "Taj Banquet Hall",
    "donor_city": "Mumbai",
    "created_at": "2026-11-24T12:30:00",
    "updated_at": "2026-11-24T12:30:00",
    "donor": {
      "id": 4,
      "email": "taj.banquets@example.com",
      "full_name": "Rajesh Mehra",
      "phone": "+919876543210"
    },
    "donor_profile": {
      "id": 2,
      "user_id": 4,
      "organization_name": "Taj Banquet Hall",
      "org_type": "banquet",
      "contact_person": "Rajesh Mehra",
      "phone": "+919876543210",
      "address": "Gate 3, Taj Banquet, Colaba",
      "city": "Mumbai",
      "pincode": "400001",
      "fssai_license_no": "FSSAI-11223344",
      "created_at": "2026-11-20T10:00:00",
      "updated_at": "2026-11-20T10:00:00"
    }
  }
}
```

---

### 3. Remove / Moderate Listing

**`PATCH /api/admin/food-listings/<listing_id>/moderate`**

Allows an administrator to cancel an active listing.

#### Request Body
```json
{
  "action": "cancel",
  "reason": "Listing violates food safety temperature guidelines."
}
```

#### Moderation Business Rules
1. **Action Requirement:** `action` must strictly be `"cancel"`.
2. **Status Eligibility:** Only listings with status `'available'` or `'partially_claimed'` can be cancelled.
3. **Disallowed Statuses:** Listings with status `'fully_claimed'`, `'expired'`, or `'cancelled'` cannot be cancelled (returns `409 Conflict`).
4. **Quantity Invariant:** `available_quantity` is **not** modified.
5. **No Physical Deletion:** Soft-state transition to `'cancelled'`; record is preserved for reporting and audit integrity.
6. **Pessimistic Row Locking:** Acquires `SELECT ... FOR UPDATE` on the `FoodListing` record inside an isolated transaction.
7. **Audit Trail:** An immutable row is created in `audit_logs` with `action="LISTING_CANCELLED"`.
8. **Donor Notification:** In-app `Notification` is sent to the donor with the moderation reason.

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "message": "Food listing cancelled successfully by administrator.",
  "food_listing": {
    "id": 18,
    "title": "Vegetable Biryani - 50 Portions",
    "status": "cancelled",
    "..." : "..."
  }
}
```

#### Error Responses
- **`400 Bad Request`**: Malformed JSON or invalid schema (e.g. unknown action).
- **`404 Not Found`**: Listing ID does not exist.
- **`409 Conflict`**: Listing is not active (e.g. already fully claimed or cancelled).
```json
{
  "status": "error",
  "message": "Cannot moderate food listing with status 'fully_claimed'. Only active listings (available or partially claimed) can be cancelled."
}
```

---

## Security and Authorization

1. **Live Administrator Verification:** Both `@role_required("admin")` and `@verified_required` decorators inspect live database records. Token role claims alone are never trusted.
2. **Payload Validation:** Strict Marshmallow validation with `unknown = RAISE` rejects unexpected or malicious fields.
3. **Transaction Isolation:** Concurrency conflicts are prevented using pessimistic row-level locking (`with_for_update()`).

---

## Audit Logging & Notifications

### Audit Log Record
```json
{
  "user_id": 1,
  "action": "LISTING_CANCELLED",
  "entity_name": "FoodListing",
  "entity_id": 18,
  "details": {
    "action": "cancel",
    "previous_status": "available",
    "new_status": "cancelled",
    "listing_title": "Vegetable Biryani - 50 Portions",
    "donor_id": 4,
    "reason": "Listing violates food safety temperature guidelines."
  },
  "ip_address": "192.168.1.10"
}
```

### Donor Notification
- **Recipient:** `listing.donor_id`
- **Title:** `"Food Listing Cancelled by Administrator"`
- **Message:** `"Your food listing 'Vegetable Biryani - 50 Portions' has been cancelled by an administrator. Reason: Listing violates food safety temperature guidelines."`
- **Type:** `"general"`
