# Phase 9D – Donor Food Listing Management Frontend

## 1. Overview & Objective

Phase 9D implements the complete **Donor Food Listing Management** frontend interface for **FoodBridge** at `E:\FoodBridge\frontend`.

Verified donors can:
1. Browse and filter their published surplus food listings by status (`available`, `partially_claimed`, `fully_claimed`, `expired`, `cancelled`).
2. Publish new food listings with strict validation for portion quantities, categories, units, and date ordering invariants.
3. View comprehensive listing details including available vs. total portions, pickup logistics, and handling instructions.
4. Edit eligible listings with automatic protections against reducing quantities below already claimed amounts.
5. Cancel eligible listings with a clear confirmation dialog and real-time status updates.

All interactions connect directly to the existing Flask backend endpoints (`/api/food-listings/*`) without modifying backend code or the MySQL database.

---

## 2. API Endpoints & Service Integration

A dedicated service was created at [`frontend/src/services/foodListingService.js`](file:///E:/FoodBridge/frontend/src/services/foodListingService.js) using the centralized Axios client with automatic JWT token attachment.

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Get My Listings** | `GET` | `/api/food-listings/my-listings` | Retrieves the donor's listings with `page`, `per_page`, and optional `status` filter. |
| **Get Listing Details**| `GET` | `/api/food-listings/<listing_id>` | Retrieves full details of a specific listing owned by the authenticated donor. |
| **Publish Listing** | `POST` | `/api/food-listings` | Creates a new surplus food listing matching `FoodListingCreateSchema`. |
| **Update Listing** | `PUT` | `/api/food-listings/<listing_id>` | Updates an eligible listing matching `FoodListingUpdateSchema`. |
| **Cancel Listing** | `PATCH` | `/api/food-listings/<listing_id>/cancel` | Cancels an eligible listing (blocks cancelled, expired, or fully claimed items). |

---

## 3. UI Components & Feature Capabilities

### A. Food Listings Directory (`src/pages/donor/DonorListingsPage.jsx`)
- **Top Bar:** Organization title, total listing counter, and prominent `+ Publish New Listing` button.
- **Status Filter Bar:** Quick-filter buttons for `All Statuses`, `Available`, `Partially Claimed`, `Fully Claimed`, `Expired`, and `Cancelled`.
- **Card Grid Layout:**
  - Category pill (e.g. `Cooked Meals`, `Baked Goods`, `Raw Ingredients`).
  - Status badge with color coding:
    - `available`: Emerald Green (`bg-emerald-100 text-emerald-800`).
    - `partially_claimed`: Amber Orange (`bg-amber-100 text-amber-800`).
    - `fully_claimed`: Blue (`bg-blue-100 text-blue-800`).
    - `expired`: Rose Red (`bg-rose-100 text-rose-800`).
    - `cancelled`: Slate Gray (`bg-slate-100 text-slate-700`).
  - Available vs. Total quantity ratio with dynamic progress bar (`available / total`).
  - Pickup deadline and expiry date display.
  - Action buttons:
    - `Details`: Always available.
    - `Edit`: Available only if status is not `cancelled` or `expired`.
    - `Cancel`: Available only if status is not `fully_claimed`, `cancelled`, or `expired`.
- **Pagination:** Clean Previous / Next controls showing current page and total listings count.
- **Empty States:** Renders [`EmptyState`](file:///E:/FoodBridge/frontend/src/components/common/EmptyState.jsx) when no listings match or none have been published.

### B. Publish Food Listing Modal
- **Form Inputs:**
  - `title`: Required, 3–255 characters.
  - `category`: Select one of 7 backend categories: `cooked_meals`, `raw_ingredients`, `packaged_food`, `baked_goods`, `fruits_vegetables`, `beverages`, `other`.
  - `total_quantity`: Required positive number.
  - `unit`: Select one of 6 backend units: `kg`, `meals`, `packets`, `liters`, `trays`, `boxes`.
  - `prepared_at`: Datetime-local picker.
  - `expiry_time`: Datetime-local picker.
  - `pickup_deadline`: Datetime-local picker.
  - `pickup_address`: Required, minimum 3 characters (prefilled with donor's registered address).
  - `storage_handling_instructions`: Required, minimum 3 characters.
  - `image_url`: Optional URL.
- **Date Invariant Validation:**
  - `expiry_time` must be later than `prepared_at`.
  - `pickup_deadline` cannot be later than `expiry_time`.
  - `pickup_deadline` cannot be earlier than `prepared_at`.
- **Field-Level Errors:** Surfaces Marshmallow errors inline.

### C. Edit Food Listing Modal
- Loads existing values into editable inputs.
- Enforces quantity integrity check: `total_quantity` cannot be reduced below already claimed portions (`total_quantity - available_quantity`).
- Disallowed for cancelled or expired listings.

### D. Listing Details Modal
- Full view displaying complete metadata:
  - Title, category, status, food photo if provided.
  - Portion breakdown cards (Available vs. Total).
  - Pickup logistics: Prepared time, pickup deadline, expiry time, pickup street address.
  - Storage & handling instructions.
  - Publication & last update timestamps.
  - Direct edit/cancel shortcuts for eligible listings.

### E. Cancel Listing Confirmation Dialog
- Explicit warning dialog explaining that cancellation withdraws all remaining unreserved portions from public NGO discovery.
- Prevents accidental one-click cancellations.
- Refreshes listing state immediately upon confirmation.

---

## 4. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/foodListingService.js` | **Created** | Dedicated API client for food listings CRUD and cancellation endpoints. |
| `frontend/src/pages/donor/DonorListingsPage.jsx` | **Updated** | Comprehensive listing directory, create modal, edit modal, details modal, cancel dialog. |
| `docs/PHASE_9D_DONOR_FOOD_LISTING_MANAGEMENT.md` | **Created** | Architectural documentation for Phase 9D. |

---

## 5. Production Build Verification

Executed command:
```bash
npm --prefix frontend run build
```

Result:
```
vite v6.4.6 building for production...
transforming...
✓ 141 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:   0.37 kB
dist/assets/index-BiqCbq0e.css   31.03 kB │ gzip:   6.09 kB
dist/assets/index-fTJE1muP.js   417.72 kB │ gzip: 111.09 kB
✓ built in 14.28s
```

**Result:** Clean compilation with exit code `0`. Zero JSX syntax errors, zero broken dependencies, and optimized bundle output.
