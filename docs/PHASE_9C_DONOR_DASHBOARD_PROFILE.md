# Phase 9C – Donor Dashboard and Profile Management

## 1. Overview & Objectives

Phase 9C implements the **Donor Dashboard** (`/donor/dashboard`) and **Donor Profile Management** (`/donor/profile`) in the FoodBridge frontend application at `E:\FoodBridge\frontend`.

This phase connects verified food donors directly to live operational data from the existing Flask backend APIs without modifying backend code or the MySQL database.

---

## 2. Inspected Backend Endpoints & Data Contracts

All frontend integration conforms strictly to existing backend implementations:

### A. Donor Profile (`/api/donor/profile`)
- **`GET /api/donor/profile`**:
  - Requires: `@role_required("donor")`, `@verified_required`.
  - Response:
    ```json
    {
      "status": "success",
      "message": "Donor profile retrieved successfully.",
      "profile": {
        "user_id": 1,
        "email": "contact@bistro.com",
        "full_name": "Chef Marco",
        "phone": "+919876543210",
        "role": "donor",
        "status": "verified",
        "organization_name": "Green Leaf Bistro",
        "org_type": "restaurant",
        "contact_person": "Marco Rossi",
        "organization_phone": "+919876543210",
        "address": "123 Food Street",
        "city": "Bengaluru",
        "pincode": "560001",
        "fssai_license_no": "11223344556677",
        "created_at": "2026-...",
        "updated_at": "2026-..."
      }
    }
    ```
- **`PUT /api/donor/profile`**:
  - Schema: `DonorProfileUpdateSchema` (with `unknown = RAISE`).
  - Permitted Updatable Fields: `full_name`, `phone`, `organization_name`, `org_type`, `contact_person`, `organization_phone`, `address`, `city`, `pincode`, `fssai_license_no`.
  - Protected / Non-Updatable Fields: `user_id`, `email`, `role`, `status`, `password`, `created_at`, `updated_at`.

### B. Food Listings (`/api/food-listings/my-listings`)
- Returns the authenticated donor's listings with pagination and status filters.
- Used to compute:
  - `Total Listings`: `GET /api/food-listings/my-listings?per_page=1` (`total`).
  - `Active Listings`: `GET /api/food-listings/my-listings?status=available&per_page=1` (`total`).

### C. Donation Requests (`/api/donor/donation-requests`)
- Returns requests submitted by verified NGOs on the authenticated donor's listings.
- Used to compute:
  - `Pending Claims`: `GET /api/donor/donation-requests?status=pending&per_page=1` (`pagination.total_items`).
  - `Approved Claims`: `GET /api/donor/donation-requests?status=approved&per_page=1` (`pagination.total_items`).
  - `Recent Claims Feed`: `GET /api/donor/donation-requests?per_page=5` (`donation_requests`).

### D. Pickups (`/api/donor/pickups`)
- Returns pickup records created for the donor's approved claims.
- Used to compute:
  - `Completed Pickups`: `GET /api/donor/pickups?status=completed&per_page=1` (`pagination.total_items`).
  - `Upcoming Pickups Feed`: `GET /api/donor/pickups?per_page=5` (`pickups`).

### E. Notifications (`/api/notifications`)
- Returns live user alerts.
- Used to populate the `Recent Alerts` feed (`GET /api/notifications?per_page=5`).

---

## 3. Frontend Architecture & Implementation

### A. Donor API Service (`src/services/donorService.js`)
- Centralized Axios client integrating with JWT auth interceptor.
- Methods:
  - `getProfile()`: Retrieves donor profile.
  - `updateProfile(updates)`: Sanitizes payload against `ALLOWED_FIELDS` to avoid unknown field rejections.
  - `getMyListings(params)`: Calls `/api/food-listings/my-listings`.
  - `getDonationRequests(params)`: Calls `/api/donor/donation-requests`.
  - `getPickups(params)`: Calls `/api/donor/pickups`.
  - `getNotifications(params)`: Calls `/api/notifications`.
  - `getDashboardSummary()`: Runs parallel queries using `Promise.allSettled` to aggregate summary metrics and activity feeds without cascading failures.

### B. Donor Dashboard (`src/pages/donor/DonorDashboardPage.jsx`)
- **Welcome Banner:** Displays organization name, establishment type, verified badge, and quick navigation actions.
- **5 Summary Metric Cards:**
  1. *Total Listings*: Total meals published.
  2. *Active Available*: Fresh surplus ready for NGO claim.
  3. *Pending Claims*: Claims waiting for donor approval.
  4. *Approved Claims*: Claims ready for pickup scheduling.
  5. *Rescues Done*: Completed collections.
- **Recent Donation Requests Feed:** Displays listing title, requested quantity, NGO name & city, and status badge. Shows `EmptyState` when no requests exist.
- **Upcoming & Active Pickups Feed:** Displays listing title, collector NGO, scheduled collection time, and status. Shows `EmptyState` when empty.
- **Quick Operations Panel:** 1-click links to publish listings, review claims, manage handovers, and update profile.
- **Recent Alerts Feed:** Unread/read styled alert cards.

### C. Donor Profile Management (`src/pages/donor/DonorProfilePage.jsx`)
- **Dual Mode (View / Edit):**
  - *View Mode:* Organizes registered information across three cards:
    1. Organization & Business Identity (Name, Type, FSSAI license).
    2. Contact Information (Contact person, Account email [marked read-only], Phone, Organization phone).
    3. Pickup Logistics & Address (Street address, City, Pincode).
  - *Edit Mode:* Accessible via "Edit Profile Details" button. Renders validated form fields with cancel/reset capability.
- **Validation:** Enforces non-empty constraints, min/max lengths, and enum values matching `DonorProfileUpdateSchema`.
- **Global Auth Synchronization:** Upon successful `PUT`, calls `refreshUser()` from `AuthContext` to immediately update user details in the top `Navbar` and `Sidebar`.
- **Backend Error Handling:** Displays field-level Marshmallow error messages.

---

## 4. UI & Design Compliance

- Deep green primary palette (`bg-emerald-700`, `bg-emerald-900`, `text-emerald-800`).
- Warm orange secondary palette (`bg-amber-500`, `text-amber-800`, `bg-amber-50`).
- Clean white and light gray backgrounds (`bg-white`, `bg-slate-50`).
- Responsive layouts adapting smoothly across desktop, tablet, and mobile views.
- Reusable components utilized: `LoadingSpinner`, `ErrorMessage`, `EmptyState`, `Navbar`, `Sidebar`.

---

## 5. Production Build Verification

Command executed:
```bash
npm --prefix frontend run build
```

Result:
```
vite v6.4.6 building for production...
transforming...
✓ 140 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:   0.38 kB
dist/assets/index-DOB6IJ2A.css   29.31 kB │ gzip:   5.84 kB
dist/assets/index-BpzkWYgd.js   383.52 kB │ gzip: 105.84 kB
✓ built in 140 modules transformed
```

**Result:** Exit code `0` with zero JSX syntax errors, zero broken imports, and optimized bundle output.
