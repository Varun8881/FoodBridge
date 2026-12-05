# Phase 9H – NGO Dashboard and Profile Management Frontend

## 1. Overview & Objectives

Phase 9H establishes the personalized **NGO Dashboard and Profile Management** frontend for **FoodBridge** at `E:\FoodBridge\frontend`.

Connecting directly with existing backend APIs (`/api/ngo/profile`, `/api/ngo/donation-requests`, `/api/ngo/pickups`, `/api/ngo/food-listings`, and `/api/notifications`), this phase enables verified non-profit partners (NGOs) to:
1. Access a dedicated, personalized dashboard displaying live operational metrics, claim request statuses, upcoming scheduled pickups, and notifications.
2. View registered non-profit organization credentials, official contacts, and community operational reach.
3. Edit organization details with strict frontend validation conforming to backend `NgoProfileUpdateSchema` rules.
4. Prevent modification of immutable account fields (email, user ID, role, verification status).
5. Seamlessly synchronize live profile updates across the global authentication context via `refreshUser()`.

All features interact exclusively with existing backend endpoints without modifying any backend code or the MySQL database schema.

---

## 2. API Endpoints & Service Integration

A dedicated service client was established at [`frontend/src/services/ngoService.js`](file:///E:/FoodBridge/frontend/src/services/ngoService.js) using the centralized Axios instance with automatic JWT Bearer token attachment.

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Get NGO Profile** | `GET` | `/api/ngo/profile` | Retrieves authenticated NGO profile details, organization credentials, and account metadata. |
| **Update NGO Profile** | `PUT` | `/api/ngo/profile` | Updates NGO profile with strict parameter filtering to respect backend `unknown=RAISE`. |
| **List NGO Requests** | `GET` | `/api/ngo/donation-requests` | Retrieves donation requests submitted by the NGO, filterable by status (`pending`, `approved`, etc.). |
| **List NGO Pickups** | `GET` | `/api/ngo/pickups` | Retrieves collection pickup records belonging to the NGO, filterable by status (`scheduled`, `completed`, etc.). |
| **Browse Food Listings** | `GET` | `/api/ngo/food-listings` | Fetches active surplus food listings to calculate available donation opportunities. |
| **Get Notifications** | `GET` | `/api/notifications` | Retrieves in-app alerts and notifications for the authenticated user. |

### Dashboard Data Aggregation (`ngoService.getDashboardSummary`)
The service aggregates live metrics concurrently using `Promise.allSettled` with graceful fallbacks:
- `totalRequests`: Total donation requests submitted by this NGO.
- `pendingRequests`: Requests awaiting donor approval.
- `approvedRequests`: Requests approved by donors and pending pickup.
- `completedPickups`: Food rescues successfully collected and confirmed.
- `availableSurplusCount`: Active surplus food donations available to claim.
- `recentRequests`: Top 5 recent donation requests with live status badges.
- `upcomingPickups`: Top 5 upcoming scheduled collection appointments.
- `recentNotifications`: Top 5 recent notifications.

---

## 3. UI Components & Feature Capabilities

### A. NGO Dashboard (`src/pages/ngo/NgoDashboardPage.jsx`)
- **Welcome Banner:**
  - Personalized organization greeting with NGO name, primary contact person, city location, and beneficiary capacity.
  - Live account verification badge (`verified` or `pending`).
  - Quick action buttons: "Browse Surplus Food" (`/ngo/browse-food`) and "My Requests" (`/ngo/requests`).
- **Summary Metric Cards:**
  - **Total Requests:** Direct link to claims directory.
  - **Pending Review:** Real-time count of pending donor approvals.
  - **Approved Claims:** Quick shortcut to collection pickups.
  - **Completed Pickups:** Total successfully collected donations.
- **Available Surplus Food Notice:** An alert banner informing the NGO when active surplus food listings exist in the system, with a one-click "Browse Now" shortcut.
- **Recent Activity Grid:**
  - **Recent Donation Requests Feed:** Displays food listing title, portion quantity, donor organization name, submission date, and status badges (`pending`, `approved`, `completed`, `rejected`, `cancelled`).
  - **Upcoming Scheduled Pickups Feed:** Displays food listing title, scheduled pickup date/time, collection address, and link to collection information.
  - **Recent Notifications Feed:** Compact list of recent platform alerts with unread highlight styling.
  - **Food Safety & Verification Capsule:** Guidance on OTP presentation upon physical collection and food handling verification.
- **Empty & Error States:** Integrates [`EmptyState`](file:///E:/FoodBridge/frontend/src/components/common/EmptyState.jsx) when sections have no activity, and [`ErrorMessage`](file:///E:/FoodBridge/frontend/src/components/common/ErrorMessage.jsx) with retry capabilities.

### B. NGO Profile Management (`src/pages/ngo/NgoProfilePage.jsx`)
- **Dual Mode (View / Edit):**
  - **View Mode:** Polished presentation of Organization Credentials (NGO Name, Registration Number, Beneficiary Capacity), Contact & Communication (Contact Person, Organization Phone, Representative Name), Operational Address & Reach (Address, City, Pincode), and a Protected Account Metadata capsule.
  - **Edit Mode:** Interactive form enabling partial or full updates of updatable attributes.
- **Field Validation:**
  - `ngo_name`: Required, 2–255 characters.
  - `registration_number`: Required, 2–100 characters.
  - `contact_person`: Required, 2–150 characters.
  - `organization_phone`: Required, 5–20 characters.
  - `operational_address`: Required, minimum 3 characters.
  - `city`: Required, 2–100 characters.
  - `pincode`: Required, 3–20 characters.
  - `beneficiary_capacity`: Optional, positive integer.
  - Real-time client-side validation + inline error messages on touched fields.
- **Security & Immutability:**
  - Strict parameter sanitization ensures protected fields (`email`, `role`, `status`, `user_id`) are never included in `PUT` payloads.
  - Protected fields are displayed as read-only.
- **State Synchronization:**
  - Calls `refreshUser()` from `AuthContext` on successful profile update to synchronize user headers and layout state immediately.

---

## 4. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/ngoService.js` | **Created** | Dedicated API client for NGO profile, requests, pickups, listings, notifications, and dashboard summary aggregation. |
| `frontend/src/pages/ngo/NgoDashboardPage.jsx` | **Updated** | Complete NGO dashboard with welcome section, 4 summary metric cards, recent requests, upcoming pickups, and notifications feeds. |
| `frontend/src/pages/ngo/NgoProfilePage.jsx` | **Updated** | Full NGO profile management supporting view and edit modes, validation, and live synchronization. |
| `docs/PHASE_9H_NGO_DASHBOARD_PROFILE.md` | **Created** | Comprehensive technical and architectural documentation for Phase 9H. |

---

## 5. Production Build Verification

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
dist/assets/index-2Ypiy7J3.css   39.07 kB │ gzip:   7.24 kB
dist/assets/index-BH_pN3Uz.js   517.16 kB │ gzip: 128.37 kB
✓ built in 12.93s
```
- **Exit Code:** `0` (Success, 0 errors, 0 warnings).

---

## 6. Commitments & Constraints Preserved
- **Backend Code:** Zero changes made to backend routes, models, schemas, or database migrations.
- **Database Schema:** MySQL tables and records remain completely untouched.
- **Scope Integrity:** Did not implement NGO food browsing, donation request creation, or pickup confirmation in this phase (preserved for subsequent phases).
- **Test Integrity:** No test suites, database cleanups, or destructive audits executed.
