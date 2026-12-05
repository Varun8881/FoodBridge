# Phase 9I – NGO Food Browsing Frontend

## 1. Overview & Objectives

Phase 9I implements the complete **NGO Food Browsing** frontend for **FoodBridge** at `E:\FoodBridge\frontend`.

Connecting directly with the existing backend Phase 5B NGO Food Browsing APIs (`/api/ngo/food-listings` and `/api/ngo/food-listings/<id>`), this phase allows authenticated and verified non-profit organizations (NGOs) to:
1. Browse actively available surplus food listings from restaurants, hotels, bakeries, caterers, and supermarkets.
2. Search available donations in real-time by title (`search`).
3. Filter donations by valid category (`cooked_meals`, `raw_ingredients`, `packaged_food`, `baked_goods`, `fruits_vegetables`, `beverages`, `other`) and donor city (`city`).
4. View comprehensive donation details in a dedicated modal (portion quantities, preparation timestamp, pickup deadline, expiry time, storage/handling guidance, and donor organization information).
5. Enforce privacy and safety protocols: private donor street addresses and personal contact phone numbers are withheld in accordance with the backend API contract.
6. Provide a clear transition point to the upcoming Phase 9J claim request submission workflow without prematurely executing mutations.

All features interact exclusively with existing backend endpoints without modifying any backend code or the MySQL database schema.

---

## 2. API Endpoints & Service Integration

Service methods were enhanced in [`frontend/src/services/ngoService.js`](file:///E:/FoodBridge/frontend/src/services/ngoService.js) using the centralized Axios client with automatic Bearer token injection.

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Browse Food Listings** | `GET` | `/api/ngo/food-listings` | Fetches active surplus listings. Supports `page`, `per_page`, `category`, `city`, and `search`. |
| **Get Listing Details** | `GET` | `/api/ngo/food-listings/<listing_id>` | Retrieves comprehensive metadata and handling instructions for an active listing. |

### Strict Query Sanitization
The backend schema `NgoFoodListingQuerySchema` strictly enforces `unknown=RAISE`. The service layer sanitizes all outgoing query parameters, ensuring empty strings, null values, or unexpected keys are completely omitted.

---

## 3. UI Components & Feature Capabilities

### A. NGO Food Browsing Directory (`src/pages/ngo/NgoBrowseFoodPage.jsx`)
- **Header Banner:**
  - Displays page title, description, real-time counter of available listings (`totalCount`), and an instant manual refresh button.
- **Search & Filter Bar:**
  - **Title Search Input:** Allows keyword searching across listing titles (e.g., "Rice", "Bread", "Meals") passing the `search` parameter.
  - **Category Filter Dropdown:** Populates from validated categories (`Cooked Meals`, `Raw Ingredients`, `Packaged Food`, `Baked Goods`, `Fruits & Vegetables`, `Beverages`, `Other`).
  - **City Location Filter:** Allows filtering by donor operating city.
  - **Clear All Filters Action:** Instantly resets all query parameters and returns to page 1.
- **Surplus Food Cards Grid:**
  - Responsive 3-column grid displaying:
    - Title and category badge with custom iconography.
    - Status pill (`Available` or `Partially Claimed`).
    - Available quantity vs. total quantity (`available_quantity` / `total_quantity` `unit`).
    - Donor organization name and establishment type (e.g. Hotel, Restaurant, Bakery).
    - City location.
    - Coordination deadlines: pickup deadline and listing expiry time.
    - Handling and storage instructions preview.
  - Interactive actions:
    - `View Details`: Opens full listing inspection modal.
    - `Request Food`: Opens details modal with informative "Claim in Phase 9J" banner.
- **Server-Side Pagination:** Previous/Next controls, active page indicator, total pages, and total records count.
- **Empty & Error States:** Integrates [`EmptyState`](file:///E:/FoodBridge/frontend/src/components/common/EmptyState.jsx) when no listings match filters (with a quick filter reset action), and [`ErrorMessage`](file:///E:/FoodBridge/frontend/src/components/common/ErrorMessage.jsx) with retry capabilities.

### B. Food Listing Details Modal
- Presents all data fields exposed by the backend NGO browsing endpoint:
  - Portion breakdown: available portions remaining vs. total original quantity.
  - Category badge with custom styling.
  - Time & safety milestones: preparation timestamp, pickup deadline, and food expiry time.
  - Full storage and handling instructions (e.g., temperature control, refrigeration requirements).
  - Donor organization profile: organization name, establishment type, and city.
  - **Privacy Banner:** Explains that exact street pickup addresses and personal phone numbers are released to authorized NGO collectors upon donor request approval.
  - **Phase 9J Claim Notice:** Informs the user that claim submission and portion reservations will be active in Phase 9J.

---

## 4. Privacy & Food Safety Compliance

1. **Donor Privacy Protection:**
   - As enforced by the backend `_serialize_listing_for_ngo` helper, exact street pickup addresses and donor telephone numbers are strictly withheld during browsing.
   - The frontend never attempts to probe unauthorized endpoints or bypass privacy boundaries.
2. **Food Safety Disclosures:**
   - No unverified safety claims or invented certifications are displayed.
   - Preparation timestamps, expiry times, pickup deadlines, and storage/handling instructions provided by donors are presented prominently.
3. **Read-Only Directory:**
   - NGOs cannot edit, mutate, or cancel donor food listings.

---

## 5. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/ngoService.js` | **Updated** | Exported `FOOD_CATEGORIES`, added `search` parameter support in `getAvailableFoodListings`, and added `getFoodListingDetails`. |
| `frontend/src/pages/ngo/NgoBrowseFoodPage.jsx` | **Updated** | Complete food browsing directory, search bar, category & city filters, cards grid, details modal, and pagination. |
| `docs/PHASE_9I_NGO_FOOD_BROWSING.md` | **Created** | Comprehensive technical and architectural documentation for Phase 9I. |

---

## 6. Production Build Verification

The frontend application was verified using the production build:
```bash
npm --prefix frontend run build
```

**Build Output:**
```
> foodbridge-frontend@1.0.0 build
> vite build

vite v6.4.6 building for production...
transforming...
✓ 147 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:   0.38 kB
dist/assets/index-Ce24V0HU.css   40.04 kB │ gzip:   7.40 kB
dist/assets/index-BKGOagv0.js   534.49 kB │ gzip: 131.80 kB
✓ built in 8.63s
```
- **Exit Code:** `0` (Success, 0 errors, 0 warnings).

---

## 7. Known Limitations & Next Scope (Phase 9J)
- **Donation Claim Submission:** In accordance with the strict scope boundary, submitting donation requests (`POST /api/ngo/donation-requests`) is reserved for **Phase 9J**. The "Request Food" button opens the details modal with a clear explanation that claim submissions will be enabled in Phase 9J.
- **Backend Schema Strictness:** `NgoFoodListingQuerySchema` strictly prohibits unknown query keys; the frontend ensures only `page`, `per_page`, `category`, `city`, and `search` are transmitted.
