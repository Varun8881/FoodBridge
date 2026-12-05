# Phase 9F – Donor Pickup and Handover Coordination Frontend

## 1. Overview & Objectives

Phase 9F delivers the complete **Donor Pickup and Handover Coordination** frontend for **FoodBridge** at `E:\FoodBridge\frontend`.

Building directly upon the completed backend Phase 7A (`/api/donor/pickups/*`) and the frontend request approval workflow in Phase 9E, this phase allows authenticated and verified donors to:
1. View a directory of all collection pickups resulting from approved donation requests across their food listings.
2. Filter pickups by their lifecycle status (`scheduled`, `completed`, `failed`, `expired`) with server-side pagination.
3. Inspect complete pickup and listing context in a comprehensive details modal (including pickup address, portion quantities, recipient NGO details, handover milestones, and storage instructions).
4. Coordinate and schedule pickup collection windows with recipient NGOs (`PATCH /api/donor/pickups/<pickup_id>/schedule`), strictly validating future timestamps and adhering to the listing's pickup deadline and expiry time.
5. Report unfulfilled or failed pickups (`PATCH /api/donor/pickups/<pickup_id>/fail`) with optional donor failure notes.
6. Maintain strict OTP verification security: the frontend never exposes or requests internal hash representations (`pickup_otp_hash`) and complies with one-time verification protocols.

All features interact directly with the existing Flask backend endpoints without altering any backend code or the MySQL database schema.

---

## 2. API Endpoints & Service Integration

A dedicated service client was established at [`frontend/src/services/donorPickupService.js`](file:///E:/FoodBridge/frontend/src/services/donorPickupService.js) utilizing the centralized Axios instance with automatic Bearer token injection.

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **List Donor Pickups** | `GET` | `/api/donor/pickups` | Retrieves pickups for the donor's listings. Accepts `page`, `per_page`, and optional `status` filter (`scheduled`, `completed`, `failed`, `expired`). |
| **Get Pickup Details** | `GET` | `/api/donor/pickups/<pickup_id>` | Retrieves comprehensive metadata and associated context for a specific pickup record. |
| **Schedule Pickup Time** | `PATCH` | `/api/donor/pickups/<pickup_id>/schedule` | Sets or reschedules the agreed collection window (`scheduled_pickup_time` in ISO format) and optional `donor_notes`. |
| **Mark Pickup Failed** | `PATCH` | `/api/donor/pickups/<pickup_id>/fail` | Marks a scheduled pickup as failed with optional `donor_notes` stating the reason. |

### Strict Query & Payload Sanitization
- `PickupQuerySchema` in the backend uses `unknown=RAISE`. The service layer strictly omits empty, null, or undefined parameters to avoid validation rejections.
- The `schedule` API requires ISO 8601 UTC strings. The frontend converts datetime input directly to ISO strings before transmission.

---

## 3. UI Components & Feature Capabilities

### A. Donor Pickups Directory (`src/pages/donor/DonorPickupsPage.jsx`)
- **Header Bar:** Displays current page context, active donor count, total pickups pill, and an instant refresh button.
- **Status Filter Bar:** Interactive filter tabs for `All Statuses`, `Scheduled`, `Completed`, `Failed`, and `Expired` with active styling and a one-click filter reset.
- **Pickup Coordination Cards:**
  - Distinct status badges with color coding and indicator dots:
    - `scheduled`: Amber badge with glowing pulse indicator.
    - `completed`: Emerald badge representing successful handover.
    - `failed`: Rose badge for unfulfilled or cancelled collections.
    - `expired`: Slate badge for expired collection windows.
  - Food listing title, category pill, and portion quantities (`requested_quantity` / `total_quantity`).
  - Recipient NGO details including organization name and city.
  - Coordination milestones: scheduled pickup time, actual handover time, pickup deadline, and listing expiry.
  - Contextual action buttons:
    - `View Details`: Accessible across all pickup records.
    - `Schedule Time` / `Reschedule`: Visible for active `scheduled` pickups.
    - `Report Failed`: Visible for active `scheduled` pickups.
- **Server-Side Pagination:** Previous/Next controls, current page index, total page counter, and total items indicator.
- **Empty & Error States:** Seamlessly integrates [`EmptyState`](file:///E:/FoodBridge/frontend/src/components/common/EmptyState.jsx) when no pickups exist or match the active filter, and [`ErrorMessage`](file:///E:/FoodBridge/frontend/src/components/common/ErrorMessage.jsx) with retry capabilities.

### B. Pickup Details Modal (`details`)
- Presents the full lifecycle details of the collection:
  - Food listing details: title, category, pickup address, portion claimed, and storage/handling instructions.
  - Recipient NGO partner: verified organization name, city location, and initial request notes.
  - Coordination timelines: scheduled collection time, actual handover time, listing pickup deadline, expiry time, OTP expiration timestamp, and record creation date.
  - Handover notes: separate sections for donor instructions and NGO notes.
  - Protocol information banner explaining that the collecting NGO will present their 6-digit OTP in person to verify collection.

### C. Schedule Pickup Window Modal (`schedule`)
- Allows donors to schedule or reschedule the physical collection appointment with the NGO:
  - Displays context card with listing title, recipient NGO, pickup deadline, and food expiry time.
  - Datetime input with dynamic `min` (current time) and `max` (earliest of pickup deadline or expiry time).
  - Client-side validation ensuring:
    - Time is selected.
    - Time is in the future (`> now`).
    - Time is on or before `pickup_deadline`.
    - Time is on or before `expiry_time`.
  - Optional `donor_notes` textarea (max 1000 characters) for access notes (e.g., gate instructions or contact preferences).
  - Dispatches `PATCH /api/donor/pickups/<pickup_id>/schedule`, displays backend error banners if validation fails, and shows loading feedback during save.

### D. Report Pickup Failure Modal (`fail`)
- Warning confirmation dialog preventing accidental triggers:
  - Clarifies that marking a pickup as failed permanently closes the coordination for that record and notifies the NGO.
  - Optional `donor_notes` textarea (max 1000 characters) to document the failure reason (e.g., "Collector did not arrive during agreed window").
  - Dispatches `PATCH /api/donor/pickups/<pickup_id>/fail`, updates the UI immediately, and presents a dismissible success confirmation banner.

### E. OTP Security & Protection
- Adheres strictly to FoodBridge security architecture:
  - The backend never includes `pickup_otp_hash` in serialized responses.
  - The frontend never attempts to fetch or construct plain OTPs from pickup endpoints (the plain OTP is only returned upon request approval in Phase 9E).
  - No OTPs or sensitive hashes are logged, saved to `localStorage`, `sessionStorage`, or stored in component caches.

---

## 4. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/donorPickupService.js` | **Created** | Dedicated API service client for listing, details, scheduling, and failure reporting on donor pickups. |
| `frontend/src/pages/donor/DonorPickupsPage.jsx` | **Updated** | Comprehensive donor pickup directory, details view, schedule modal, and failure modal. |
| `docs/PHASE_9F_DONOR_PICKUP_HANDOVER.md` | **Created** | Complete technical and architectural documentation for Phase 9F. |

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
✓ 143 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:   0.37 kB
dist/assets/index-CeiwlIvU.css   36.45 kB │ gzip:   6.85 kB
dist/assets/index-FzKniLeH.js   468.23 kB │ gzip: 119.50 kB
✓ built in 12.62s
```
- **Exit Code:** `0` (Success)
- **Errors/Warnings:** `0`

---

## 6. Commitments & Constraints Preserved
- **Backend Unchanged:** Zero modifications to backend routes, models, schemas, or database migrations.
- **Database Schema:** No changes to MySQL schema, tables, or existing records.
- **Role Scoping:** Only donor-accessible endpoints used; NGO confirmation APIs are preserved for NGO phases.
- **Test Integrity:** No test suites or database cleanups executed.
