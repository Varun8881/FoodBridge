# Phase 9J – NGO Donation Request Management Frontend

## 1. Overview & Objectives

Phase 9J implements the complete **NGO Donation Request Management** frontend for **FoodBridge** at `E:\FoodBridge\frontend`.

Connecting directly with backend Phase 6A NGO Donation Requests APIs (`/api/ngo/donation-requests/*`), this phase allows authenticated and verified non-profit organizations (NGOs) to:
1. Submit donation claim requests on active available surplus food listings directly from the food browsing catalog (`POST /api/ngo/donation-requests`).
2. Validate portion quantities and optional request notes according to backend schema rules.
3. Track and manage their claim requests in a dedicated console with status filters (`pending`, `approved`, `rejected`, `cancelled`, `completed`) and server-side pagination.
4. Inspect comprehensive request details and donor organization context.
5. Safely cancel their own pending donation requests (`PATCH /api/ngo/donation-requests/<request_id>/cancel`) via a confirmation dialog.
6. Enforce strict privacy rules: private donor addresses and direct contact phone numbers remain protected before donor request approval.

All features interact exclusively with existing backend endpoints without modifying any backend code or the MySQL database schema.

---

## 2. API Endpoints & Service Integration

Methods in [`frontend/src/services/ngoService.js`](file:///E:/FoodBridge/frontend/src/services/ngoService.js) were enhanced using the centralized Axios instance with automatic Bearer token injection.

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Submit Donation Request** | `POST` | `/api/ngo/donation-requests` | Submits a claim request for a specific food listing (`food_listing_id`, `requested_quantity`, `request_notes`). |
| **List My Requests** | `GET` | `/api/ngo/donation-requests` | Retrieves paginated requests submitted by the NGO, filterable by status. |
| **Get Request Details** | `GET` | `/api/ngo/donation-requests/<request_id>` | Retrieves comprehensive metadata and listing context for a specific claim. |
| **Cancel Request** | `PATCH` | `/api/ngo/donation-requests/<request_id>/cancel` | Cancels a pending donation request. Allowed strictly when `status === 'pending'`. |

### Security & Identity Derivation
- In accordance with backend security rules, the client never passes `ngo_id`. The backend exclusively derives the NGO's identity from the authenticated JWT token.
- `unknown=RAISE` is strictly respected: only allowed attributes (`food_listing_id`, `requested_quantity`, and non-empty `request_notes`) are sent in `POST` payloads.

---

## 3. UI Components & Feature Workflows

### A. Donation Request Submission (`src/pages/ngo/NgoBrowseFoodPage.jsx`)
- **Integrated Submission Modal:**
  - Invoked directly by clicking "Request Food" on any available listing card or from the listing details modal.
  - Summarizes the listing title, donor organization, and available portion quantity.
  - Form Fields:
    - `requested_quantity`: Number input with a "Claim All Available" shortcut button.
    - `request_notes`: Textarea (max 500 characters) with real-time character counter for logistics or distribution notes.
  - Validation:
    - Quantity must be positive (`> 0`).
    - Quantity cannot exceed currently available quantity.
    - Maximum 2 decimal places to respect MySQL `NUMERIC(10,2)` column precision.
  - Concurrency & Double-Submit Protection: Disables submit button and renders a spinner while in flight.
  - Confirmation View:
    - Replaces the form with a success summary showing request ID, portion quantity, and donor name.
    - Offers shortcuts: "View in My Requests" (`/ngo/requests`) or "Browse More Food".
    - Automatically triggers a directory refresh to show updated listings.

### B. My Food Requests Console (`src/pages/ngo/NgoRequestsPage.jsx`)
- **Header Bar:**
  - Displays page title, total claims count pill, and an instant manual refresh button.
  - Direct shortcut to "Browse Surplus Food" (`/ngo/browse-food`).
- **Status Filter Bar:**
  - Filter pills for `All Requests`, `Pending Review`, `Approved`, `Rejected`, `Cancelled`, and `Completed`.
  - Active filter highlight and one-click filter reset action.
- **Request Cards Feed:**
  - Displays:
    - Request ID and status badge (`pending` [amber with pulse], `approved` [emerald], `rejected` [rose], `cancelled` [slate], `completed` [purple]).
    - Associated food listing title and category pill.
    - Donor organization name and city.
    - Claimed portion quantity vs. available portion.
    - Submission date/time.
    - Pickup deadline and food expiry timestamps.
    - Request notes excerpt.
  - Contextual Actions:
    - `View Details`: Always available.
    - `Cancel Request`: Visible and accessible only for requests in `pending` status.
    - `Collection Info`: Visible for `approved` requests linking to `/ngo/pickups`.
- **Request Details Modal (`details`):**
  - Full view displaying portion claimed, listing title, donor details, pickup deadline, expiry time, handling instructions, and custom request notes.
  - Privacy notice clarifying that street addresses and collection instructions will be unlocked upon approval.
- **Cancel Confirmation Modal (`cancelConfirm`):**
  - Confirmation modal warning the NGO that cancelling will forfeit the pending claim and prevent donor approval.
  - Calls `PATCH /api/ngo/donation-requests/<request_id>/cancel` and updates local state.
- **Pagination & Responsive Feedback:**
  - Server-side pagination controls (Previous/Next, page info, total items).
  - Integrates [`EmptyState`](file:///E:/FoodBridge/frontend/src/components/common/EmptyState.jsx), [`LoadingSpinner`](file:///E:/FoodBridge/frontend/src/components/common/LoadingSpinner.jsx), and [`ErrorMessage`](file:///E:/FoodBridge/frontend/src/components/common/ErrorMessage.jsx) with retry.

---

## 4. Privacy & Authorization Compliance

1. **Donor Privacy Protection:**
   - Exact street pickup addresses and personal donor telephone numbers are withheld prior to claim approval.
2. **Role & Action Enforcement:**
   - NGOs cannot approve or reject donation requests (strictly donor privileges).
   - NGOs cannot cancel non-pending requests (`approved`, `rejected`, `completed`, `cancelled`).
3. **Food Safety & Portion Limits:**
   - Quantity inputs are constrained to `<= available_quantity`.
   - Handling and storage guidelines are shown prominently.

---

## 5. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/ngoService.js` | **Updated** | Added `createDonationRequest`, `getDonationRequestDetails`, `cancelDonationRequest`, and exported `REQUEST_STATUSES`. |
| `frontend/src/pages/ngo/NgoBrowseFoodPage.jsx` | **Updated** | Enabled Request Food workflow with interactive request submission modal, quantity validation, and success navigation. |
| `frontend/src/pages/ngo/NgoRequestsPage.jsx` | **Updated** | Complete My Food Requests console with status filters, request cards, details modal, cancel confirmation modal, and pagination. |
| `docs/PHASE_9J_NGO_DONATION_REQUEST_MANAGEMENT.md` | **Created** | Comprehensive technical and architectural documentation for Phase 9J. |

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
dist/assets/index-BoYwfuAi.css   40.27 kB │ gzip:   7.44 kB
dist/assets/index-OjeqvPWP.js   563.92 kB │ gzip: 136.10 kB
✓ built in 8.39s
```
- **Exit Code:** `0` (Success, 0 errors, 0 warnings).

---

## 7. Known Limitations & Next Scope (Phase 9K)
- **Pickup Coordination & OTP Confirmation:** Entering pickup OTPs to confirm physical collection is reserved for **Phase 9K**. Approved claims currently direct NGOs to the pickups coordination hub where collection confirmation will be active.
- **Concurrency & Duplication:** If an NGO already has an active request (`pending` or `approved`) on the same food listing, the backend returns HTTP 409 Conflict, which the frontend displays clearly in an error alert.
