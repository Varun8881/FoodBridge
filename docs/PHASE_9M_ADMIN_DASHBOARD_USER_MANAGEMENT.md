# Phase 9M – Admin Dashboard and User Management Frontend

## 1. Overview & Objectives

Phase 9M implements the complete **Admin Dashboard** and **User Management Directory** frontend for **FoodBridge** at `E:\FoodBridge\frontend`.

Connecting directly with the completed backend Phase 8A Admin Management API (`/api/admin/*`), this phase enables verified platform administrators to:
1. Monitor platform-wide live aggregates, including community sizes, pending verifications, active food listings, donation claims, and completed collections.
2. Search and filter user accounts by full name, email address, role (`donor`, `ngo`, `admin`), and account status (`pending`, `verified`, `rejected`, `suspended`).
3. Inspect complete user dossiers and registration profiles (including FSSAI license numbers for donors and Darpan/registration IDs for NGOs) without ever exposing password hashes or private tokens.
4. Execute account lifecycle management actions (`verify`, `reject`, `suspend`, `reactivate`) with mandatory confirmation modals and optional reason/notes inputs.
5. Strictly enforce self-modification restrictions (administrators cannot alter their own account status) and admin protection rules (administrator accounts cannot be suspended or rejected via user management endpoints).

No backend routes, schemas, models, or MySQL database tables were modified.

---

## 2. API Endpoints & Service Integration

A centralized administrative API service client was created at [`frontend/src/services/adminService.js`](file:///E:/FoodBridge/frontend/src/services/adminService.js) using the configured Axios client with automatic JWT Bearer token injection.

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Dashboard Metrics** | `GET` | `/api/admin/dashboard` | Returns SQL-aggregated statistics across users, listings, requests, and pickups. |
| **List Users** | `GET` | `/api/admin/users` | Returns paginated user accounts with optional `role`, `status`, and `search` query filters. |
| **Get User Dossier** | `GET` | `/api/admin/users/<user_id>` | Returns detailed account information along with full `donor_profile` or `ngo_profile` details. |
| **Verify User** | `PATCH` | `/api/admin/users/<user_id>/verify` | Transitions a pending donor or NGO account to `verified`. Dispatches in-app notification and records an audit log. |
| **Reject User** | `PATCH` | `/api/admin/users/<user_id>/reject` | Transitions a pending account to `rejected` with an optional reason string. |
| **Suspend User** | `PATCH` | `/api/admin/users/<user_id>/suspend` | Transitions an active account to `suspended` with an optional suspension reason. |
| **Reactivate User** | `PATCH` | `/api/admin/users/<user_id>/reactivate` | Restores a suspended account back to `verified` with optional reactivation notes. |

### Query Parameter Sanitization
- Backend query schemas (`AdminUserQuerySchema`, `AdminStatusActionSchema`) enforce `unknown=RAISE`. The frontend client strictly strips empty strings, nulls, and undefined keys before issuing requests.

---

## 3. UI Components & Feature Capabilities

### A. Admin Dashboard (`src/pages/admin/AdminDashboardPage.jsx`)
- **Header Banner**: Administrator greeting, verified admin badge, live aggregate indicator, "User Management" link, and manual refresh button.
- **Urgent Action Banner**: High-priority alert highlighted in amber when pending donor or NGO accounts require review, linking directly to filtered views (`/admin/users?status=pending`).
- **Account Verification Pipeline**: Five visual cards tracking pending donors, pending NGOs, verified users, suspended accounts, and rejected registrations, each linking directly to pre-filtered user views.
- **Community Demographics**: Total users, total donors, and total NGOs with descriptive summaries.
- **Food Rescue Operations**: Total listings, active listings, total donation requests, pending claims, and completed handover pickups.
- **Operational Hubs Navigation**: Quick navigation to User Directory (`/admin/users`), Food Listing Moderation (`/admin/food-listings` - Phase 9N), and Reports & Analytics (`/admin/reports` - Phase 9O).
- **Loading & Error States**: Integrated with `LoadingSpinner` and `ErrorMessage` retry handling.

### B. Admin User Management Directory (`src/pages/admin/AdminUsersPage.jsx`)
- **Search & Filters**:
  - Keyword search across `full_name` and `email` with quick clear button.
  - Role dropdown filter (`All Roles`, `Food Donors`, `NGOs`, `Administrators`).
  - Status dropdown filter (`All Statuses`, `Pending Review`, `Verified`, `Rejected`, `Suspended`).
  - "Pending Approvals Only" one-click preset pill.
  - "Clear Filters" button when any filter or search term is applied.
  - URL parameter synchronization via `useSearchParams` (supports direct linking from dashboard).
- **Directory Layout**:
  - Responsive desktop table and mobile card feed.
  - Displays user avatar, full name, email, phone number, role badge, organization details (name, org type, city), status badge with pulsing dot, and localized registration date.
- **User Detail Modal (`GET /api/admin/users/<user_id>`)**:
  - Displays account identity, role, status, contact details, user ID, creation date, and last updated timestamp.
  - For Donors: Organization name, establishment type, contact person, phone, city, pincode, full address, and FSSAI license number.
  - For NGOs: NGO name, registration/Darpan ID, contact person, phone, city, pincode, operational address, and daily beneficiary capacity.
  - Password hashes, security tokens, and credentials are never displayed or exposed.
- **Account Lifecycle Actions & Confirmation Dialogs**:
  - Every status change triggers an action modal requiring explicit confirmation.
  - Reason / notes textarea for `reject`, `suspend`, and `reactivate` actions (up to 500 characters).
  - Clear distinction between positive actions (emerald "Verify", "Reactivate") and destructive actions (rose "Reject", "Suspend").
  - Prevents action button re-submission during processing.
  - Refreshes directory data and open modal details upon success.
- **Safety & Authorization Guards**:
  - Self-modification prevention: Actions on the logged-in administrator's account are disabled with a "Your Account" indicator.
  - Admin protection: Actions on other administrator accounts are disabled with an "Admin Protected" indicator.

---

## 4. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/adminService.js` | **Created** | Admin API service for dashboard statistics, user directory listing, user details, and status actions. |
| `frontend/src/pages/admin/AdminDashboardPage.jsx` | **Updated** | Complete admin dashboard with real aggregated metrics, approval alert banner, and hub navigation. |
| `frontend/src/pages/admin/AdminUsersPage.jsx` | **Updated** | Complete user directory with search, role/status filtering, user dossier modal, and lifecycle action dialogs. |
| `docs/PHASE_9M_ADMIN_DASHBOARD_USER_MANAGEMENT.md` | **Created** | Technical architecture and operational documentation for Phase 9M. |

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
dist/index.html                   0.57 kB │ gzip:   0.37 kB
dist/assets/index-ShnMvMTj.css   44.61 kB │ gzip:   8.03 kB
dist/assets/index-8wa2KRBm.js   648.33 kB │ gzip: 149.02 kB
✓ built in 8.81s
```

Compilation completed cleanly with exit code 0.

---

## 6. Known Limitations & Scope Boundary

1. **Food Listing Moderation**:
   - The Food Listing Moderation hub (`/admin/food-listings`) is scheduled for implementation in Phase 9N.
2. **Reports & Impact Analytics**:
   - Monthly reports, CSV/PDF exports, and donor activity rankings (`/admin/reports`) are scheduled for Phase 9O.
3. **Admin Credential Creation**:
   - Initial administrative accounts are created through secure backend seeds or database administration; no administrative signup form is exposed on the public frontend.
