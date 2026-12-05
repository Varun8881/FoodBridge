# Phase 9E – Donor Donation Request Management Frontend

## 1. Overview & Objectives

Phase 9E implements the complete **Donor Donation Request Management** frontend for **FoodBridge** at `E:\FoodBridge\frontend`.

Verified donors can:
1. Review incoming donation claims submitted by verified non-profit partners (NGOs) across all of their published food listings.
2. Filter requests by status (`pending`, `approved`, `rejected`, `completed`, `cancelled`).
3. Inspect complete claim metadata, including requesting charity details, claimed portions, stock availability, and pickup deadlines.
4. Approve pending requests with automated stock deduction, creation of an atomic pickup record, and secure generation of a one-time collection OTP.
5. Display the plaintext OTP once in memory with copy functionality and security guidance without persisting it to browser storage.
6. Decline pending requests, keeping food portions available for other charities.

All interactions connect directly to the existing Flask backend endpoints (`/api/donor/donation-requests/*`) without modifying backend files or the MySQL database schema.

---

## 2. API Endpoints & Service Integration

A dedicated service was created at [`frontend/src/services/donorDonationRequestService.js`](file:///E:/FoodBridge/frontend/src/services/donorDonationRequestService.js) using the centralized Axios client with automatic JWT token attachment.

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Get Donation Requests** | `GET` | `/api/donor/donation-requests` | Retrieves incoming requests with `page`, `per_page`, `status`, and `food_listing_id`. |
| **Get Request Details** | `GET` | `/api/donor/donation-requests/<request_id>` | Retrieves comprehensive details for a specific claim on the donor's listings. |
| **Approve Request** | `PATCH` | `/api/donor/donation-requests/<request_id>/approve` | Atomically locks stock, deducts claimed quantity, sets status to `approved`, creates a `PickupRecord`, and returns the plaintext OTP. |
| **Reject Request** | `PATCH` | `/api/donor/donation-requests/<request_id>/reject` | Declines a pending request without decrementing stock and notifies the NGO. |

---

## 3. UI Components & Feature Capabilities

### A. Donor Requests Directory (`src/pages/donor/DonorRequestsPage.jsx`)
- **Header Bar:** Shows total claim count, establishment name, and a quick-refresh queue button.
- **Status Filter Bar:** Multi-pill filter for `All Requests`, `Pending Review`, `Approved`, `Rejected`, `Completed`, and `Cancelled`.
- **Request Queue Cards:**
  - Claim ID, submission timestamp, and colored status badge.
  - Listing title and food category.
  - Requesting NGO name and operating city.
  - Claimed portion quantity with real-time stock availability comparison.
  - NGO request note display.
  - Action buttons:
    - `View Details`: Always accessible.
    - `Approve`: Visible only for `pending` status. Disabled if requested portions exceed available stock.
    - `Decline`: Visible only for `pending` status.
- **Pagination:** Controls with previous/next navigation, active page indicator, and total claims counter.
- **Empty & Error States:** Integrates [`EmptyState`](file:///E:/FoodBridge/frontend/src/components/common/EmptyState.jsx) when no requests exist or match filters, and [`ErrorMessage`](file:///E:/FoodBridge/frontend/src/components/common/ErrorMessage.jsx) with retry actions.

### B. Request Details Modal
- Full view presenting:
  - Food listing title and category.
  - Claimed amount vs. current available stock in the listing.
  - NGO organization name, operating zone/city, and custom request notes.
  - Pickup deadline and food expiry timestamps.
  - Creation and update milestones.
  - Direct `Approve Claim` and `Decline` action shortcuts for pending items.

### C. Approval Confirmation Dialog
- Explicit confirmation displaying the portion quantity and requesting NGO name.
- Clarifies the automatic stock deduction and creation of the collection pickup record.
- Disables interaction and renders a loading spinner during execution to prevent duplicate requests.

### D. Secure Plaintext OTP Display Modal
- **Strict Compliance with Security Rules:**
  - The plaintext OTP is extracted immediately from the `PATCH /approve` response (`res.otp`).
  - Rendered in a prominent, high-contrast modal with large monospace font and letter spacing (`tracking-[0.25em]`).
  - Single-click clipboard copy button with visual confirmation feedback.
  - Displays expiration timestamp (`res.otp_expires_at` — valid for 30 minutes).
  - Explicit security notice:
    > "⚠️ Crucial Security Notice — Displayed Only Once: This OTP is never stored in browser storage, profile, or notifications. Once closed, the plaintext OTP cannot be viewed again. Provide this code in person to the NGO collector to verify handover."
  - **Memory-Only State:** The OTP is held solely in local React component state. It is never written to `localStorage`, `sessionStorage`, global context, notifications, or console logs.
  - Closing the modal or navigating away wipes the OTP state completely.

### E. Rejection Confirmation Dialog
- Rejection confirmation explaining that declining the claim frees portions for other charities.
- Calls `PATCH /reject`, updates the UI immediately, and notifies the NGO.

---

## 4. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/donorDonationRequestService.js` | **Created** | Dedicated API client for donor request querying, approval, and rejection. |
| `frontend/src/pages/donor/DonorRequestsPage.jsx` | **Updated** | Full requests directory, details view, approval confirmation, secure OTP modal, and rejection dialog. |
| `docs/PHASE_9E_DONOR_DONATION_REQUESTS.md` | **Created** | Comprehensive architectural documentation for Phase 9E. |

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
✓ 142 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:   0.37 kB
dist/assets/index-5LXU-1eY.css   33.53 kB │ gzip:   6.41 kB
dist/assets/index-DRjTE0NB.js   439.53 kB │ gzip: 114.47 kB
✓ built in 11.80s
```

**Result:** Clean compilation with exit code `0`. Zero JSX syntax errors, zero missing imports, and optimized bundle output.
