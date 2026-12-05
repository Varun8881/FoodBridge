# Phase 9N – Admin Food Listing Moderation Frontend

## 1. Overview & Objectives

Phase 9N implements the complete **Admin Food Listing Moderation** console for **FoodBridge** at `E:\FoodBridge\frontend`.

Connecting directly with the completed backend Phase 8B Listing Moderation API (`/api/admin/food-listings/*`), this phase enables verified administrators to:
1. Review all surplus food donations across all food donors, including total/available quantities, categories, statuses, and critical expiry/pickup deadlines.
2. Filter listings by listing status (`available`, `partially_claimed`, `fully_claimed`, `expired`, `cancelled`), food category (`cooked_meals`, `raw_ingredients`, etc.), donor organization name, and city.
3. Search listings by title keyword.
4. Inspect comprehensive listing dossiers including donor organization info, authorized contact details, pickup address, storage and handling instructions, and attached photos.
5. Execute administrative listing moderation (soft cancellation) on active listings (`available` or `partially_claimed`) with mandatory confirmation modals and optional reason tracking.
6. Enforce that terminal/closed listings (`fully_claimed`, `expired`, or already `cancelled`) cannot be modified, and that moderation is a soft delist rather than physical deletion.

No backend routes, schemas, models, or MySQL database tables were modified.

---

## 2. API Endpoints & Service Integration

[`frontend/src/services/adminService.js`](file:///E:/FoodBridge/frontend/src/services/adminService.js) was extended with three dedicated administrative methods:

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **List Food Listings** | `GET` | `/api/admin/food-listings` | Returns paginated food listings with support for `status`, `category`, `search`, `organization_name`, and `city` query filters. |
| **Get Listing Dossier** | `GET` | `/api/admin/food-listings/<listing_id>` | Returns full listing details along with donor contact info, pickup address, storage instructions, and timestamps. |
| **Moderate Listing** | `PATCH` | `/api/admin/food-listings/<listing_id>/moderate` | Submits `{ action: 'cancel', reason?: string }` to cancel an active listing. Records an audit log entry and notifies the donor. |

### Query Parameter Sanitization
- Backend query schemas (`AdminFoodListingQuerySchema`, `AdminModerateListingSchema`) strictly enforce `unknown=RAISE`. The service layer strips undefined or empty parameters before dispatching requests.

---

## 3. UI Components & Feature Capabilities

### A. Admin Food Listing Directory (`src/pages/admin/AdminFoodListingsPage.jsx`)
- **Header Banner**: Admin moderation badge, Phase 8B API indicator, navigation back to `/admin/dashboard`, and manual refresh button.
- **Search & Multi-Filter Toolbar**:
  - Title keyword search (`search`).
  - Status filter dropdown (`All Statuses`, `available`, `partially_claimed`, `fully_claimed`, `expired`, `cancelled`).
  - Category filter dropdown (`All Categories`, `cooked_meals`, `raw_ingredients`, `packaged_food`, `baked_goods`, `fruits_vegetables`, `beverages`, `other`).
  - Donor organization name search (`organization_name`).
  - Donor city search (`city`).
  - One-click status presets: "Available Only" and "Partially Claimed".
  - "Clear Filters" button when any filter or search query is applied.
  - Active URL parameter synchronization via `useSearchParams`.
- **Directory Layout**:
  - Responsive desktop table and mobile card feed.
  - Displays listing title, category badge and icon, listing ID, donor organization name, city, available/total quantity with percentage claim progress bar, status badge with pulsing dot, and expiry/pickup deadlines.
- **Listing Dossier Modal (`GET /api/admin/food-listings/<listing_id>`)**:
  - Title, status, and category badges.
  - Quantities breakdown: total quantity, available quantity, unit, and claim progress.
  - Preparation time, expiry time, pickup deadline, creation, and last update timestamps.
  - Logistics panel: pickup address and highlighted storage & handling instructions callout.
  - Donor profile: organization name, establishment type, contact person, authorized phone, city, pincode, and FSSAI license number.
  - Attached photo preview (if `image_url` is present).
  - Moderation button directly in modal footer for eligible listings.
  - **Security Guarantee**: Password hashes and private credentials are never exposed or requested.

### B. Moderation (Soft Cancellation) Workflow
- **Eligibility Validation**:
  - Moderation action is exclusively enabled for active listings (`status === 'available'` or `status === 'partially_claimed'`).
  - For listings with status `fully_claimed`, `expired`, or `cancelled`, the action button is replaced with a muted indicator.
- **Confirmation Modal**:
  - Clear explanation: Moderation performs an administrative soft cancellation, updating the status to `cancelled` and preventing new claims while preserving existing audit logs and completed claims.
  - Optional moderation reason input (up to 500 characters) specifying policy violations (e.g., hygiene hazard, mislabelled ingredients).
  - Processing states with loading spinners and disabled action buttons.
  - On success: closes modal, shows dismissible green alert banner, and refreshes directory and open details.

### C. Dashboard Integration (`src/pages/admin/AdminDashboardPage.jsx`)
- Updated Total Food Listings and Active Listings metric cards to link directly to pre-filtered moderation views (`/admin/food-listings` and `/admin/food-listings?status=available`).
- Activated the "Food Listing Moderation" operational hub card with link to `/admin/food-listings`.

---

## 4. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/adminService.js` | **Modified** | Added `getFoodListings`, `getFoodListingDetails`, `moderateFoodListing`, `ADMIN_FOOD_CATEGORIES`, and `ADMIN_FOOD_STATUSES`. |
| `frontend/src/pages/admin/AdminFoodListingsPage.jsx` | **Created / Implemented** | Full food listing moderation console with multi-attribute filtering, listing dossier modal, and cancellation dialog. |
| `frontend/src/pages/admin/AdminDashboardPage.jsx` | **Modified** | Activated food listing metric card links and operational hub link to `/admin/food-listings`. |
| `docs/PHASE_9N_ADMIN_FOOD_LISTING_MODERATION.md` | **Created** | Comprehensive technical and operational documentation for Phase 9N. |

---

## 5. Production Build Verification

The complete frontend application was verified using the Vite production build:
```bash
npm --prefix frontend run build
```

**Build Output:**
```
> foodbridge-frontend@1.0.0 build
> vite build

vite v6.4.6 building for production...
transforming...
✓ 148 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:   0.38 kB
dist/assets/index-_At8zUMT.css   45.37 kB │ gzip:   8.12 kB
dist/assets/index-Bi6DNhsX.js   679.97 kB │ gzip: 154.99 kB
✓ built in 5.89s
```

Compilation completed cleanly with exit code 0.

---

## 6. Known Limitations & Scope Boundaries

1. **Reports & Impact Analytics**:
   - Periodic summary reports, audit export, and donor rankings (`/admin/reports`) are scheduled for Phase 9O.
2. **Physical Deletion Prohibition**:
   - In accordance with audit compliance, food listings are soft-cancelled rather than physically deleted from the database.
3. **Quantity Editing Prohibition**:
   - Administrators cannot alter listing quantities or reassign listing ownership. Only status cancellation with audit reasoning is permitted.
