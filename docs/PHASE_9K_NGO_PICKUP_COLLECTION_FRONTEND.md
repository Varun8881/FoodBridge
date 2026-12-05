# Phase 9K – NGO Pickup and Collection Confirmation Frontend

## 1. Overview & Objectives

Phase 9K delivers the complete **NGO Pickup and Collection Confirmation** frontend for **FoodBridge** at `E:\FoodBridge\frontend`.

Connecting directly with backend Phase 7A Pickup Management endpoints (`/api/ngo/pickups/*`), this phase allows authenticated and verified non-profit organizations (NGOs) to:
1. Manage their approved collection appointments across donor listings with server-side pagination and lifecycle status filtering (`scheduled`, `completed`, `failed`, `expired`).
2. Access the verified collection street address (`pickup_address`), food storage handling guidelines, and agreed collection schedule.
3. Confirm physical collection and handover by submitting the 6-digit verification OTP provided in person by the donor (`PATCH /api/ngo/pickups/<pickup_id>/confirm`).
4. Transition pickup records and associated donation requests to `completed` in real-time upon successful OTP verification.
5. Adhere strictly to zero-storage OTP security requirements (no persistence in browser storage, memory-only state, instant memory wipe).

All features interact exclusively with existing backend endpoints without altering any backend code or the MySQL database schema.

---

## 2. API Endpoints & Service Integration

Enhanced methods in [`frontend/src/services/ngoService.js`](file:///E:/FoodBridge/frontend/src/services/ngoService.js) using the centralized Axios instance with automatic JWT Bearer token attachment:

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **List NGO Pickups** | `GET` | `/api/ngo/pickups` | Retrieves pickups for the authenticated NGO. Accepts `page`, `per_page`, and `status`. |
| **Get Pickup Details** | `GET` | `/api/ngo/pickups/<pickup_id>` | Retrieves full details of a specific pickup record. |
| **Confirm Collection (OTP)** | `PATCH` | `/api/ngo/pickups/<pickup_id>/confirm` | Submits the 6-digit OTP and optional `ngo_notes` to verify physical handover. |

### Query & Payload Sanitization
- `PickupQuerySchema` strictly enforces `unknown=RAISE`. The service layer strictly passes only sanitized parameters (`page`, `per_page`, `status`).
- `NgoConfirmPickupSchema` strictly enforces `unknown=RAISE`. Only `otp` (6-digit string) and optional trimmed `ngo_notes` are transmitted in `PATCH /confirm` payloads.

---

## 3. UI Components & Feature Capabilities

### A. NGO Pickup Directory (`src/pages/ngo/NgoPickupsPage.jsx`)
- **Header Banner:**
  - Displays page title, description, live total pickups counter, and a manual refresh button.
  - Shortcut link to "My Requests" (`/ngo/requests`).
- **Status Filter Bar:**
  - Multi-tab status selector for `All Statuses`, `Scheduled`, `Completed`, `Failed`, and `Expired`.
  - Active tab styling and quick one-click filter reset.
- **Pickup Cards Feed:**
  - Status badges with distinct color palettes:
    - `scheduled`: Amber badge with glowing pulse indicator.
    - `completed`: Emerald badge indicating successful rescue.
    - `failed`: Rose badge for unfulfilled collections.
    - `expired`: Slate badge for expired handover windows.
  - Food listing title and category pill.
  - Donor organization name, business type, and city.
  - Approved portion quantity and unit (`requested_quantity` `unit`).
  - Agreed pickup schedule (formatted localized date & time).
  - **Exposed Collection Address:** Prominently highlights the authorized collection street address (`pickup_address`) with pin iconography to guide NGO drivers/collectors.
  - Handover milestones: listing pickup deadline, OTP expiration timestamp (`otp_expires_at`), and completion time (`actual_pickup_time`).
  - Donor notes excerpt.
  - Contextual Actions:
    - `View Details`: Opens comprehensive details modal.
    - `Confirm Collection`: Displayed exclusively for `scheduled` pickups; opens the OTP confirmation modal.
- **Server-Side Pagination:** Previous/Next controls, active page number, total pages, and total count.
- **Empty & Error States:** Seamlessly integrates [`EmptyState`](file:///E:/FoodBridge/frontend/src/components/common/EmptyState.jsx), [`LoadingSpinner`](file:///E:/FoodBridge/frontend/src/components/common/LoadingSpinner.jsx), and [`ErrorMessage`](file:///E:/FoodBridge/frontend/src/components/common/ErrorMessage.jsx) with retry.

### B. OTP Collection Confirmation Modal
- **Eligibility:** Enabled exclusively for pickups with `status === 'scheduled'`.
- **Summary Header:** Summarizes listing title, donor name, approved portion, and OTP expiry milestone.
- **6-Digit Monospace OTP Input:**
  - Input field styled with centered, large-scale monospace typography (`font-mono text-center tracking-[0.3em] font-black text-2xl`).
  - Numeric filter restricting input to 6 digits (`/^\d{6}$/`).
- **Optional NGO Notes:** Textarea (max 1000 characters) for logging food inspection and handover observations (e.g. food temperature, bag condition).
- **Double-Submit Protection:** Disables the submission button and displays a loading spinner while the transaction is being verified by the backend.
- **Error Feedback:** Renders clear error banners for invalid OTP (HTTP 400) or expired OTP (HTTP 409).
- **Live Transition:** On successful verification, updates local status to `completed`, records `actual_pickup_time`, wipes the OTP from memory, and displays a dismissible success confirmation.

### C. Pickup Details Modal (`details`)
- Comprehensive modal view displaying:
  - Exact verified collection point address in a high-contrast container.
  - Food listing details: title, category, portion claimed, total published quantity, and storage handling instructions.
  - Donor organization details and city.
  - Coordination milestones: agreed pickup time, actual handover time, pickup deadline, and OTP validity.
  - Handover notes (both donor instructions and NGO notes).
  - "Confirm Collection" action shortcut when `status === 'scheduled'`.

---

## 4. OTP Security & Privacy Enforcement

1. **Zero-Storage Policy:**
   - OTP values are kept strictly in transient local React component state (`const [otpValue, setOtpValue] = useState('')`).
   - OTPs are **never** persisted to `localStorage`, `sessionStorage`, global context, or URL parameters.
   - The OTP state is wiped immediately upon modal closure, cancel, or successful confirmation.
2. **No Backend OTP Leaks:**
   - As enforced by the backend `_serialize_pickup` helper, `pickup_otp_hash` is never exposed.
   - The frontend never attempts to fetch or construct plain OTPs from pickup endpoints.
3. **Authorized Address Exposure:**
   - Exact street pickup addresses are revealed to the NGO only on approved pickups as authorized by the backend.
4. **No Console Logging:**
   - Entered OTPs are never logged to browser console or telemetry.

---

## 5. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/ngoService.js` | **Updated** | Added `confirmPickup`, `getPickupDetails`, and exported `PICKUP_STATUSES`. |
| `frontend/src/pages/ngo/NgoPickupsPage.jsx` | **Updated** | Complete NGO pickup directory, address display, details modal, and secure OTP confirmation modal. |
| `docs/PHASE_9K_NGO_PICKUP_COLLECTION_FRONTEND.md` | **Created** | Comprehensive technical and architectural documentation for Phase 9K. |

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
dist/index.html                   0.57 kB │ gzip:   0.37 kB
dist/assets/index-7C4n2f_0.css   41.08 kB │ gzip:   7.50 kB
dist/assets/index-BCijvQYs.js   588.10 kB │ gzip: 138.85 kB
✓ built in 8.21s
```
- **Exit Code:** `0` (Success, 0 errors, 0 warnings).

---

## 7. Known Limitations & Next Scope (Phase 9L)
- **Donor Scheduling:** Only donors can schedule or set pickup windows (`PATCH /api/donor/pickups/<id>/schedule`); NGOs view the agreed time and confirm collection upon arrival.
- **OTP Expiration:** The OTP expires 30 minutes after request approval as governed by backend Phase 7A. If expired, the backend returns HTTP 409 and marks the pickup as expired.
