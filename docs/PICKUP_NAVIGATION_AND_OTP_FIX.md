# FoodBridge – Pickups Navigation & OTP Investigation Report

**Date:** 2026-11-26  
**Document:** `docs/PICKUP_NAVIGATION_AND_OTP_FIX.md`  
**Status:** Completed & Verified  

---

## 1. Executive Summary

This report documents the resolution of the missing **Pickups** navigation in the FoodBridge web application and details the database investigation regarding the food donation claim and its OTP (One-Time Password).

### Key Takeaways
1. **Pickups Navigation Resolved:** Both Donor and NGO navigation now feature a clear, dedicated **Pickups** item in the desktop sidebar (`Sidebar.jsx`), top header (`Navbar.jsx`), and mobile dropdown menu.
2. **Database State Clarified:** Read-only inspection of `foodbridge_db` confirmed that Donation Request #1 is currently in **`status = 'pending'`**. The donor has **not yet executed the approval action**.
3. **OTP State Clarified:** No `pickup_records` entry or OTP has been generated yet. The OTP is generated cryptographically at the exact moment of donor approval (`PATCH /api/donor/donation-requests/1/approve`). The plaintext OTP was therefore **not lost**; it is awaiting approval on the Donor Claims page.

---

## 2. Part 1 – Navigation Investigation & Fixes

### Root Causes
1. **Sidebar Link Labels:** In `frontend/src/components/common/Sidebar.jsx`, the items were labeled as `Pickups & Handover` (Donor) and `Pickups & Collection` (NGO), making them inconsistent with the expected **Pickups** naming.
2. **Missing Top Navbar Links:** In `frontend/src/components/common/Navbar.jsx`, the header navigation only displayed `Dashboard`, omitting direct links to `Pickups`.
3. **Responsive Breakpoint Hiding:** On split-screen or smaller viewports (`< 768px`), `DonorLayout.jsx` and `NgoLayout.jsx` hide the sidebar (`hidden md:block`). Because the mobile menu in `Navbar.jsx` lacked role-specific links, users testing multiple browser tabs side-by-side lost all access to the Pickups view.

### Changes Applied
* **`frontend/src/components/common/Sidebar.jsx`:**
  - Donor item updated to `{ to: '/donor/pickups', label: 'Pickups', icon: '🚚' }`.
  - NGO item updated to `{ to: '/ngo/pickups', label: 'Pickups', icon: '🚚' }`.
* **`frontend/src/components/common/Navbar.jsx`:**
  - Added `getPickupsPath()` helper resolving `/donor/pickups` for Donors and `/ngo/pickups` for NGOs.
  - Added a visible **Pickups** link in desktop header navigation.
  - Added **Pickups** into the mobile/split-screen dropdown menu.
* **Route Verification:**
  - `/donor/pickups` -> `DonorPickupsPage.jsx` (Guarded by `ProtectedRoute requireVerified={true}` and `RoleBasedRoute allowedRoles={['donor']}`).
  - `/ngo/pickups` -> `NgoPickupsPage.jsx` (Guarded by `ProtectedRoute requireVerified={true}` and `RoleBasedRoute allowedRoles={['ngo']}`).

---

## 3. Part 2 – Database Investigation: Donation Request & OTP

A read-only query was executed against `foodbridge_db`:

### Database Records Found
* **Food Listing #2:**
  - Title: `Rice`
  - Donor ID: `27` (`paradise@gmail.com`)
  - Status: `available`
  - Available Quantity: `5.00 / 5.00 kg` (Deduction has **not** occurred)
* **Donation Request #1:**
  - Food Listing ID: `2`
  - NGO ID: `29` (`childsave@gmail.com`)
  - Requested Quantity: `5.00 kg`
  - Current Status: **`pending`**
  - Updated At: `2026-11-26 02:52:07 UTC`
* **Pickup Records Table (`pickup_records`):**
  - Total records: **`0`** (`NO PICKUP RECORDS`)

### Why the Pickup Record & OTP Were Not Found
The FoodBridge architecture generates `PickupRecord` rows atomically inside the donor approval transaction:
1. When Donor `paradise@gmail.com` logs in and visits `/donor/requests`, Claim #1 appears under **Pending Review**.
2. When the donor clicks **Approve** and confirms:
   - Backend endpoint `PATCH /api/donor/donation-requests/1/approve` acquires a row lock.
   - Deducts 5.00 kg from Listing #2 (transitioning status to `fully_claimed`).
   - Sets Request #1 status to `approved`.
   - Generates a cryptographically secure 6-digit OTP (`plain_otp`).
   - Stores `pickup_otp_hash` (Werkzeug PBKDF2 hash) and `otp_expires_at` (+30 minutes) in table `pickup_records` with status `scheduled`.
   - Creates an in-app notification for the NGO.
   - Returns `plain_otp` once in the API JSON response.
3. The frontend `DonorRequestsPage.jsx` captures `res.otp` and immediately displays the **One-Time Handover Passcode** modal with a copy button.

**Conclusion:** The claim was never approved in the database. Once approved by the donor, the pickup record and OTP will be generated immediately.

---

## 4. Verification Check

| Verification Point | Status | Details |
| :--- | :--- | :--- |
| **Donor Pickups Navigation** | **Working** | Visible in Sidebar (`/donor/pickups`) and Navbar |
| **NGO Pickups Navigation** | **Working** | Visible in Sidebar (`/ngo/pickups`) and Navbar |
| **Direct URL Access** | **Working** | Directly navigating to `/donor/pickups` and `/ngo/pickups` loads respective pages |
| **Pickup Record State** | **Confirmed** | 0 records in DB; awaiting donor approval of Request #1 |
| **OTP Security** | **Preserved** | Plaintext OTP is never stored in DB or logs; only hashed |
| **Frontend Production Build** | **Passed** | `npm run build` completed with 0 errors |

---

## 5. Next Steps for Demonstration

1. In Tab 1 (logged in as Donor `paradise@gmail.com`):
   - Click **Donation Requests** in the sidebar (or navigate to `http://localhost:3000/donor/requests`).
   - Locate Claim #1 for `Rice` (5.00 kg) from NGO `childsave@gmail.com`.
   - Click **Approve** and confirm in the dialog.
   - The **Collection OTP Modal** will appear immediately with the 6-digit OTP. Note this OTP down.
   - Click the newly visible **Pickups** navigation link (`/donor/pickups`) to see the scheduled pickup.
2. In Tab 2 (logged in as NGO `childsave@gmail.com`):
   - Click the newly visible **Pickups** navigation link (or navigate to `http://localhost:3000/ngo/pickups`).
   - The scheduled pickup for `Rice` will appear.
   - Click **Confirm Collection** and enter the 6-digit OTP provided by the donor.
   - The handover will verify and transition the pickup to `completed`.
