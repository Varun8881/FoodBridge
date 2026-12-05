# Phase 8C – Admin Reports and Platform Analytics API

## Overview

Phase 8C implements the **Admin Reports and Platform Analytics API** for FoodBridge. It equips platform administrators with read-only, high-performance analytical endpoints providing insights into donation throughput, monthly trends, donor/NGO participation rankings, food category distributions, and physical pickup performance.

All analytics are derived using **database-side SQL aggregation** (`COUNT`, `SUM`, `AVG`, `CASE`, `GROUP BY`) rather than loading entities into application memory.

---

## Files Created and Modified

| File | Status | Description |
|---|---|---|
| `backend/app/schemas/admin_schemas.py` | **Modified** | Added Marshmallow schemas for validating date ranges (`AdminDateRangeQuerySchema`), trend years (`AdminYearQuerySchema`), and activity ranking limits (`AdminActivityRankingQuerySchema`). |
| `backend/app/routes/admin.py` | **Modified** | Implemented the 5 reporting endpoints under the `/api/admin` blueprint prefix. |
| `docs/PHASE_8C_ADMIN_REPORTS_ANALYTICS.md` | **Created** | Complete API and architectural documentation for Phase 8C. |

---

## Endpoints Summary

All reporting endpoints require an authenticated user possessing the `admin` role and `verified` account status checked live against MySQL database records.

| HTTP Method | Path | Description |
|---|---|---|
| `GET` | `/api/admin/reports/donations` | High-level donation overview metrics with optional date range filtering (`start_date`, `end_date`). |
| `GET` | `/api/admin/reports/monthly-trends` | Monthly chronological breakdown of listings, requests, pickups, and quantity donated for a selectable `year`. |
| `GET` | `/api/admin/reports/organization-activity` | Summary of donor and NGO account statuses, plus top active donors and NGOs with configurable `limit`. |
| `GET` | `/api/admin/reports/food-categories` | Category-wise metrics: listing count, total quantity, available quantity, and completed pickups, sorted by volume. |
| `GET` | `/api/admin/reports/pickup-performance` | Pickup status counts, completion rate percentage, and average completion turnaround duration. |

---

## Endpoint Details

### 1. Donation Overview

**`GET /api/admin/reports/donations`**

Aggregates platform donation volume, quantity claimed vs. available, request status breakdown, and completed pickups.

#### Query Parameters

| Parameter | Type | Required | Format | Constraints | Description |
|---|---|---|---|---|---|
| `start_date` | Date | No | `YYYY-MM-DD` | Must be `<= end_date` | Filters records with `created_at >= start_date 00:00:00`. |
| `end_date` | Date | No | `YYYY-MM-DD` | Must be `>= start_date` | Filters records with `created_at <= end_date 23:59:59`. |

#### Metric Definitions & Date Basis
- `total_food_listings`: Total food listing rows within the date window (filtered by `FoodListing.created_at`).
- `total_listed_quantity`: `SUM(FoodListing.total_quantity)`.
- `total_available_quantity`: `SUM(FoodListing.available_quantity)`.
- `total_claimed_quantity`: `SUM(FoodListing.total_quantity - FoodListing.available_quantity)`.
- `total_donation_requests`: Total donation requests created within the date window (filtered by `DonationRequest.created_at`).
- `donation_requests_by_status`: Count of requests partitioned by status (`pending`, `approved`, `rejected`, `cancelled`, `completed`).
- `completed_pickups`: Total completed pickups created within the date window (`PickupRecord.status == 'completed'`, filtered by `PickupRecord.created_at`).

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "date_filter": {
    "start_date": "2026-01-01",
    "end_date": "2026-11-24",
    "date_basis": "created_at of respective entity records"
  },
  "metrics": {
    "total_food_listings": 85,
    "total_listed_quantity": 1250.0,
    "total_available_quantity": 300.0,
    "total_claimed_quantity": 950.0,
    "total_donation_requests": 110,
    "donation_requests_by_status": {
      "pending": 8,
      "approved": 12,
      "rejected": 5,
      "cancelled": 10,
      "completed": 75
    },
    "completed_pickups": 75
  }
}
```

---

### 2. Monthly Donation Trends

**`GET /api/admin/reports/monthly-trends`**

Provides a chronological 12-month summary (January through December) for a given year. Inactive months are zero-filled.

#### Query Parameters

| Parameter | Type | Required | Default | Constraints | Description |
|---|---|---|---|---|---|
| `year` | Integer | No | Current UTC Year | 2000 – 2100 | The calendar year to report. |

#### Metric Definitions & Date Basis
- `food_listings_created`: Count of food listings where `EXTRACT(YEAR FROM created_at) == year` and `EXTRACT(MONTH FROM created_at) == month`.
- `quantity_donated`: `SUM(FoodListing.total_quantity)` for listings created in that month.
- `donation_requests`: Count of donation requests where `EXTRACT(YEAR FROM created_at) == year` and `EXTRACT(MONTH FROM created_at) == month`.
- `completed_pickups`: Count of completed pickups where `EXTRACT(YEAR FROM actual_pickup_time) == year` and `EXTRACT(MONTH FROM actual_pickup_time) == month`.

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "year": 2026,
  "monthly_trends": [
    {
      "month": 1,
      "month_name": "January",
      "food_listings_created": 15,
      "quantity_donated": 250.0,
      "donation_requests": 20,
      "completed_pickups": 18
    },
    {
      "month": 2,
      "month_name": "February",
      "food_listings_created": 0,
      "quantity_donated": 0.0,
      "donation_requests": 0,
      "completed_pickups": 0
    }
  ]
}
```

---

### 3. Donor and NGO Activity

**`GET /api/admin/reports/organization-activity`**

Provides aggregate counts for registered organizations, alongside top active donors and NGOs.

#### Query Parameters

| Parameter | Type | Required | Default | Constraints | Description |
|---|---|---|---|---|---|
| `limit` | Integer | No | `10` | 1 – 50 | Maximum number of ranked organizations to return. |

#### Metric Definitions
- `summary.donors`: Count of users with `role == 'donor'`, broken down by total, verified, and pending.
- `summary.ngos`: Count of users with `role == 'ngo'`, broken down by total, verified, and pending.
- `top_active_donors`: Ranked by total food listings created (`COUNT(FoodListing.id) DESC, total_quantity_listed DESC`).
- `top_active_ngos`: Ranked by completed donation requests (`COUNT(DonationRequest.id) DESC, total_quantity_received DESC`).

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "summary": {
    "donors": {
      "total": 45,
      "verified": 38,
      "pending": 7
    },
    "ngos": {
      "total": 30,
      "verified": 26,
      "pending": 4
    }
  },
  "top_active_donors": [
    {
      "donor_id": 4,
      "organization_name": "Taj Banquet Hall",
      "city": "Mumbai",
      "listings_count": 28,
      "total_quantity_listed": 450.0
    }
  ],
  "top_active_ngos": [
    {
      "ngo_id": 7,
      "organization_name": "Roti Foundation Mumbai",
      "city": "Mumbai",
      "completed_requests_count": 35,
      "total_quantity_received": 520.0
    }
  ]
}
```

---

### 4. Food Category Summary

**`GET /api/admin/reports/food-categories`**

Provides category-wise distribution across all seven standard platform categories (`cooked_meals`, `raw_ingredients`, `packaged_food`, `baked_goods`, `fruits_vegetables`, `beverages`, `other`). Results are ordered by listing volume descending.

#### Metric Definitions
- `listing_count`: Total food listings in this category.
- `total_quantity`: Sum of `total_quantity` across listings in this category.
- `available_quantity`: Sum of `available_quantity` currently remaining in this category.
- `completed_pickups`: Count of completed pickups joined through `PickupRecord -> DonationRequest -> FoodListing`.

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "categories": [
    {
      "category": "cooked_meals",
      "listing_count": 45,
      "total_quantity": 650.0,
      "available_quantity": 120.0,
      "completed_pickups": 38
    },
    {
      "category": "baked_goods",
      "listing_count": 22,
      "total_quantity": 180.0,
      "available_quantity": 40.0,
      "completed_pickups": 19
    }
  ]
}
```

---

### 5. Pickup Performance

**`GET /api/admin/reports/pickup-performance`**

Analyzes physical fulfillment efficiency, completion rates, and average pickup turnaround duration.

#### Metric Definitions
- `total_pickups`: Total pickup records across all statuses.
- `completed_pickups`: Count of pickups with `status == 'completed'`.
- `currently_scheduled`: Count of pickups with `status == 'scheduled'`.
- `failed_pickups`: Count of pickups with `status == 'failed'`.
- `expired_pickups`: Count of pickups with `status == 'expired'`.
- `completion_rate_percentage`: `(completed_pickups / total_pickups) * 100`, rounded to 2 decimal places. Safely defaults to `0.0` when `total_pickups == 0`.
- `average_completion_time_minutes`: Average duration between `PickupRecord.created_at` (pickup initiation) and `PickupRecord.actual_pickup_time` (OTP verification). Computed via SQL `AVG(TIMESTAMPDIFF(SECOND, created_at, actual_pickup_time)) / 60.0`. Returns `null` if no completed pickups exist.
- `average_completion_time_hours`: Same duration converted to hours. Returns `null` if no completed pickups exist.

#### Success Response (`200 OK`)
```json
{
  "status": "success",
  "pickup_performance": {
    "total_pickups": 100,
    "completed_pickups": 85,
    "currently_scheduled": 8,
    "failed_pickups": 5,
    "expired_pickups": 2,
    "completion_rate_percentage": 85.0,
    "average_completion_time_minutes": 42.5,
    "average_completion_time_hours": 0.71,
    "time_metric_basis": "difference between created_at and actual_pickup_time for completed pickups"
  }
}
```

---

## Security & Data Integrity

1. **Role Enforcement:** All 5 endpoints are guarded by `@role_required("admin")` and `@verified_required`. Authorization is verified against live MySQL records.
2. **Read-Only Invariant:** No endpoints perform database mutations, inserts, updates, or deletes.
3. **Query Sanitization:** Parameter inputs are validated via Marshmallow with `unknown = RAISE`. Date range inversions (`start_date > end_date`) reject with `400 Bad Request`.
4. **Data Privacy:** Passwords, tokens, phone numbers, and street addresses are strictly suppressed from all report responses.
5. **Division-by-Zero Safety:** All rates and averages explicitly guard against zero denominators.
