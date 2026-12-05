# Phase 9B – Authentication and Registration Frontend

## 1. Overview & Objectives

Phase 9B completes the end-to-end frontend authentication and onboarding workflow for **FoodBridge** at `E:\FoodBridge\frontend`. It connects the React frontend directly to the existing Flask backend authentication APIs (`/api/auth/*`), supporting:

1. **Food Donors** (Commercial restaurants, hotels, bakeries, caterers, banquet halls, supermarkets, and individual donors)
2. **NGOs & Charities** (Food banks, shelters, orphanages, community kitchens)
3. **Platform Administrators** (Internal administrative login only; public registration prohibited)

---

## 2. Inspected Backend API Contracts

All frontend forms conform strictly to the backend schemas defined in `backend/app/schemas/auth_schemas.py` and endpoints in `backend/app/routes/auth.py`:

### A. Login (`POST /api/auth/login`)
- **Schema (`LoginSchema`):**
  - `email`: Required, valid email string.
  - `password`: Required string.
- **Response (`200 OK`):**
  ```json
  {
    "status": "success",
    "message": "Login successful.",
    "access_token": "<jwt_string>",
    "user": {
      "id": 1,
      "email": "user@example.com",
      "full_name": "Full Name",
      "phone": "+91...",
      "role": "donor|ngo|admin",
      "status": "pending|verified|rejected|suspended"
    },
    "profile": { ... }
  }
  ```
- **Error Responses:**
  - `400 Bad Request`: Validation failure on email or password.
  - `401 Unauthorized`: `"Invalid email or password."`

### B. Donor Registration (`POST /api/auth/register/donor`)
- **Schema (`DonorRegisterSchema`):**
  - `organization_name`: Required (2-255 characters).
  - `org_type`: Required, one of `["restaurant", "hotel", "bakery", "banquet", "caterer", "supermarket", "individual", "other"]`.
  - `contact_person`: Required (2-150 characters).
  - `full_name`: Optional (max 150 characters; falls back to `contact_person`).
  - `phone`: Required (5-20 characters).
  - `email`: Required valid email (unique across users).
  - `address`: Required (min 3 characters).
  - `city`: Required (2-100 characters).
  - `pincode`: Required (3-20 characters).
  - `fssai_license_no`: Optional (max 100 characters).
  - `password`: Required (8-128 characters).
  - `role`: Public admin registration strictly prohibited.
- **Initial Status:** Set atomically to `status: "pending"`.
- **Response (`201 Created`):** Confirmation message, access token, user record, and donor profile.

### C. NGO Registration (`POST /api/auth/register/ngo`)
- **Schema (`NgoRegisterSchema`):**
  - `ngo_name`: Required (2-255 characters).
  - `registration_number`: Required (2-100 characters).
  - `contact_person`: Required (2-150 characters).
  - `full_name`: Optional (max 150 characters; falls back to `contact_person`).
  - `phone`: Required (5-20 characters).
  - `email`: Required valid email (unique across users).
  - `operational_address`: Required (min 3 characters).
  - `city`: Required (2-100 characters).
  - `pincode`: Required (3-20 characters).
  - `beneficiary_capacity`: Required non-negative integer (default `0`).
  - `password`: Required (8-128 characters).
  - `role`: Public admin registration strictly prohibited.
- **Initial Status:** Set atomically to `status: "pending"`.
- **Response (`201 Created`):** Confirmation message, access token, user record, and NGO profile.

### D. Current User Verification (`GET /api/auth/me`)
- Requires `Authorization: Bearer <token>`.
- Returns fresh database record of the authenticated user and profile (`status: "success", user: {...}, profile: {...}`).

---

## 3. Frontend Implementation Details

### A. Login Experience (`src/pages/auth/LoginPage.jsx`)
- **Field Validation:** Real-time email regex check and required password check.
- **Password Visibility:** Toggle button switching between `password` and `text` with accessible icon indicators.
- **Duplicate Prevention:** Immediate form lock and button disability during active HTTP requests.
- **Session Expiration:** Detects `?expired=true` URL query parameter and presents a clear warning notice.
- **Status-Aware Redirection:**
  - `admin` role -> redirects immediately to `/admin/dashboard`.
  - Non-verified accounts (`pending`, `rejected`, `suspended`) -> redirects immediately to `/account-status`.
  - Verified `donor` -> redirects to `/donor/dashboard` (or previous return URL).
  - Verified `ngo` -> redirects to `/ngo/dashboard` (or previous return URL).
- **Security Guidance:** Explicitly notes that platform administrators log in using official credentials and cannot register publicly.

### B. Donor Registration (`src/pages/auth/DonorRegisterPage.jsx`)
- **Structured Sections:**
  1. *Business & Organization Information*: Brand name, Org type dropdown (8 valid types), FSSAI license input, Contact person.
  2. *Contact & Sign In Credentials*: Email address, Contact phone, Password, Confirm password.
  3. *Pickup Location & Logistics*: Street pickup address, City, Pincode.
- **Password Strength:** Real-time visual progress bar evaluating length, character casing, numbers, and symbols (`Weak`, `Medium`, `Strong`).
- **Visibility Toggles:** Independent password and confirm password reveal buttons.
- **Submission Feedback:** Displays full backend validation error mappings when returned by Flask Marshmallow.
- **Success State:** Displays confirmation message, reinforces that the account is pending administrator review, and provides a direct link to sign in.

### C. NGO Registration (`src/pages/auth/NgoRegisterPage.jsx`)
- **Structured Sections:**
  1. *Non-Profit Organization Details*: NGO name, Government registration/trust number, Contact person, Beneficiary capacity.
  2. *Contact & Sign In Credentials*: Email address, Contact phone, Password, Confirm password.
  3. *Operational Facility Address*: Distribution center / shelter address, City, Pincode.
- **Beneficiary Capacity Validation:** Enforces non-negative integer format.
- **Success State:** Confirms registration receipt, explains mandatory charity verification to safeguard food distribution, and links to sign in.

### D. Account Status Experience (`src/pages/common/AccountStatusPage.jsx`)
- **Supported Account Statuses:**
  - `pending`: Explains pending administrative verification. Provides an interactive `↻ Check Verification Status` action calling `GET /api/auth/me`. Displays feedback notice if status remains pending or updates to verified.
  - `verified`: Displays a verified badge and provides a direct entry button to the role dashboard.
  - `suspended`: Clearly explains administrative account suspension without displaying misleading operational actions.
  - `rejected`: Informs user of document verification decline and recommends checking official government documentation before re-applying.
- **Profile Summary:** Surfaces account contact name, registered email, role, organization name, license/registration numbers, and city.
- **Session Actions:** Secure sign-out button that purges `localStorage` and redirects to `/login`.

---

## 4. Security & Architecture Compliance

1. **Token Hygiene:** JWT tokens are stored under `foodbridge_token` in `localStorage`. Passwords are never stored in memory or persistence layers.
2. **Infinite Redirect Loop Prevention:** The Axios 401 response interceptor checks the current route; if the user is already on a public/auth route (`/`, `/login`, `/register/donor`, `/register/ngo`), it avoids forcing a hard redirect.
3. **Session Restoration:** On application reload or page refresh, `AuthContext` calls `authService.getCurrentUser()` to validate the stored token and retrieve live account status.
4. **No Schema or Backend Changes:** The backend remains completely unmodified and continues utilizing MySQL.

---

## 5. Production Build Verification

Executed command:
```bash
npm --prefix frontend run build
```

Build output:
```
vite v6.4.6 building for production...
transforming...
✓ 138 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:  0.38 kB
dist/assets/index-BRfQfFGe.css   26.60 kB │ gzip:  5.40 kB
dist/assets/index-CRYf76Li.js   348.18 kB │ gzip: 99.35 kB
✓ built in 8.53s
```

All 138 modules transformed cleanly with exit code `0`. Zero lint or bundling issues.
