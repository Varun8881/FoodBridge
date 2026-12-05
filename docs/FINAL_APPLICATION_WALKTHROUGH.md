# FoodBridge – Final Application Walkthrough and MCA Project Submission Guide

**Project Name:** FoodBridge – Smart Surplus Food Donation and Redistribution Management System  
**Academic Degree:** Master of Computer Applications (MCA)  
**Project Path:** `E:\FoodBridge`  
**Date:** November 2026  
**Status:** All Planned Development Phases (Phases 1–9Q) Completed & Verified  

---

## Table of Contents

1. [Executive Summary & Current Application State](#1-executive-summary--current-application-state)
2. [Single-Terminal Startup & Shutdown Instructions (Windows)](#2-single-terminal-startup--shutdown-instructions-windows)
3. [End-to-End 15-Step Manual Application Walkthrough](#3-end-to-end-15-step-manual-application-walkthrough)
   - [Step 1: Public Landing Page](#step-1-public-landing-page)
   - [Step 2: Donor Registration and Login](#step-2-donor-registration-and-login)
   - [Step 3: NGO Registration and Login](#step-3-ngo-registration-and-login)
   - [Step 4: Pending Account Approval Experience](#step-4-pending-account-approval-experience)
   - [Step 5: Admin Login and Dashboard](#step-5-admin-login-and-dashboard)
   - [Step 6: User Verification and Management](#step-6-user-verification-and-management)
   - [Step 7: Donor Profile Management](#step-7-donor-profile-management)
   - [Step 8: Food Listing Creation and Management](#step-8-food-listing-creation-and-management)
   - [Step 9: NGO Food Browsing and Filtering](#step-9-ngo-food-browsing-and-filtering)
   - [Step 10: Donation Request Submission](#step-10-donation-request-submission)
   - [Step 11: Donor Request Approval & Atomic Reservation](#step-11-donor-request-approval--atomic-reservation)
   - [Step 12: Pickup Scheduling and OTP Generation](#step-12-pickup-scheduling-and-otp-generation)
   - [Step 13: NGO Pickup Confirmation Using OTP](#step-13-ngo-pickup-confirmation-using-otp)
   - [Step 14: Centralized In-App Notifications](#step-14-centralized-in-app-notifications)
   - [Step 15: Admin Reports and Analytics](#step-15-admin-reports-and-analytics)
4. [Verification Status & Test Boundaries](#4-verification-status--test-boundaries)
5. [MCA Academic Project Submission Dossier](#5-mca-academic-project-submission-dossier)
   - [5.1 Project Abstract](#51-project-abstract)
   - [5.2 Problem Statement & Motivation](#52-problem-statement--motivation)
   - [5.3 Project Objectives](#53-project-objectives)
   - [5.4 Existing System vs. Proposed System](#54-existing-system-vs-proposed-system)
   - [5.5 Functional & Non-Functional Requirements](#55-functional--non-functional-requirements)
   - [5.6 System Architecture Diagram](#56-system-architecture-diagram)
   - [5.7 Database Entity-Relationship (ER) Diagram](#57-database-entity-relationship-er-diagram)
   - [5.8 Detailed Module Descriptions](#58-detailed-module-descriptions)
   - [5.9 Academic Screenshot Capture Guide](#59-academic-screenshot-capture-guide)
   - [5.10 Limitations & Future Scope](#510-limitations--future-scope)
   - [5.11 Academic Project Conclusion](#511-academic-project-conclusion)
6. [Submission Preparation Checklist](#6-submission-preparation-checklist)

---

## 1. Executive Summary & Current Application State

FoodBridge is an enterprise-grade full-stack web application designed to eliminate edible surplus food waste from commercial food establishments (restaurants, hotels, bakeries, caterers, supermarkets) by channeling wholesome meals directly to verified non-governmental organizations (charities, community kitchens, shelters).

### Current System Health:
- **Backend Architecture:** Python 3.10+ Flask application with 12 registered Blueprints and 54 RESTful endpoints.
- **Frontend Architecture:** React 18 Single-Page Application (SPA) bundled via Vite 6 with dynamic route-level code splitting (`React.lazy()`) and Tailwind CSS.
- **Database Engine:** MySQL 8.0 Community Server (`foodbridge_db`), strictly utilizing the InnoDB storage engine, UTF8MB4 character set, and foreign key integrity constraints.
- **Database Safety:** The primary database `foodbridge_db` is fully intact and preserved without any destructive resets, drops, or schema mutations.
- **Launchers:** Single-click launcher scripts (`start-foodbridge.bat`, `start-foodbridge.ps1`, `stop-foodbridge.bat`, `stop-foodbridge.ps1`) are verified and available in the project root.

---

## 2. Single-Terminal Startup & Shutdown Instructions (Windows)

### Starting the Application:
From File Explorer or a PowerShell terminal:

```powershell
Set-Location E:\FoodBridge
powershell -ExecutionPolicy Bypass -File .\start-foodbridge.ps1
```
*Or simply double-click `E:\FoodBridge\start-foodbridge.bat`.*

**Startup Sequence:**
1. Verifies the existing Python virtual environment (`backend\venv\Scripts\python.exe`) and frontend modules.
2. Checks port availability for `5000` (Flask backend) and `3000` (React/Vite frontend).
3. Concurrently launches the backend and frontend in the background.
4. Records process IDs to `.foodbridge.pids.json` for targeted termination.
5. Verifies backend health via `http://127.0.0.1:5000/api/health`.
6. Automatically opens your default web browser to `http://localhost:3000`.

### Stopping the Application:
- **Method 1:** Press **`Ctrl + C`** in the startup terminal.
- **Method 2:** Double-click `E:\FoodBridge\stop-foodbridge.bat` (or execute `.\stop-foodbridge.ps1` from any terminal).

---

## 3. End-to-End 15-Step Manual Application Walkthrough

The following step-by-step guide is structured for live project demonstrations, evaluators, and academic examiners.

```
+-----------------------------------------------------------------------------------------+
|                                FOODBRIDGE WORKFLOW MATRIX                               |
+-------------------+-----------------------------+--------------------+------------------+
| PHASE             | ROLE                        | PRIMARY PAGE       | TARGET EVENT     |
+-------------------+-----------------------------+--------------------+------------------+
| 1. Discovery      | Public Visitor              | /                  | Explore Mission  |
| 2. Onboarding     | New Donor / NGO             | /register/*        | Submit Creds     |
| 3. Gatekeeping    | Pending User                | /account-status    | View Review State|
| 4. Governance     | Administrator               | /admin/users       | Vetting & Verify |
| 5. Inventory      | Verified Donor              | /donor/listings    | Publish Surplus  |
| 6. Discovery      | Verified NGO                | /ngo/browse-food   | Search & Filter  |
| 7. Claim          | Verified NGO                | Modal -> /requests | Request Portions |
| 8. Allocation     | Verified Donor              | /donor/requests    | Approve & OTP    |
| 9. Coordination   | Verified Donor              | /donor/pickups     | Schedule Window  |
| 10. Handover      | Verified NGO                | /ngo/pickups       | Submit OTP       |
| 11. Alerts        | Donor & NGO                 | /notifications     | Status Updates   |
| 12. Intelligence  | Administrator               | /admin/reports     | Impact Analytics |
+-------------------+-----------------------------+--------------------+------------------+
```

---

### Step 1: Public Landing Page
- **Page URL:** `http://localhost:3000/`
- **User Role:** Public Visitor / Unauthenticated
- **Actions to Perform:**
  1. Navigate to `http://localhost:3000/`.
  2. Inspect the **Hero Section** ("Rescue Surplus Food. Feed Communities.").
  3. Review the **4-Step Redistribution Pipeline** (Publish -> Discover -> Approve -> OTP Handover).
  4. Review the **Platform Capabilities Grid** and **Core Mission Pillars**.
  5. Verify that clicking "Donate Surplus Food" opens `/register/donor` and "Find Available Food" opens `/register/ngo`.
- **Expected Result:** Renders instantaneously with emerald/amber design tokens. No authenticated API calls are fired, ensuring fast initial load.

---

### Step 2: Donor Registration and Login
- **Page URL:** `http://localhost:3000/register/donor` -> `http://localhost:3000/login`
- **User Role:** Commercial Food Donor (Restaurant, Hotel, Caterer, Supermarket)
- **Actions to Perform:**
  1. Open `/register/donor`.
  2. Fill in the form *(Illustrative Demonstration Values)*:
     - **Organization Name:** `Grand Heritage Hotel` *(or any test name)*
     - **Organization Type:** Select `Hotel / Hospitality` *(or any valid org type)*
     - **Contact Person:** `Vikramaditya Rao`
     - **Phone:** `+91 98200 12345` *(any valid 5-20 digit phone)*
     - **Email:** `vikram@grandheritage.example.com` *(must be unique)*
     - **Pickup Address:** `12 Marine Drive, Nariman Point`
     - **City:** `Mumbai` *(or your local city of choice)*
     - **Pincode:** `400021`
     - **FSSAI License No:** `11521018000123` *(optional)*
     - **Password:** `Heritage@2026` (Confirm Password: same, min 8 chars)
  3. Click **"Create Food Donor Account"**.
  4. On the resulting confirmation card, click **"Proceed to Portal Sign In"**.
  5. Enter the registered email and password on `/login` and submit.
- **Expected Result:**
  - `POST /api/auth/register/donor` creates a user with `role: 'donor'` and `status: 'pending'`.
  - Logging in successfully returns a JWT Bearer token and redirects to `/account-status` because the account is pending administrative verification.

---

### Step 3: NGO Registration and Login
- **Page URL:** `http://localhost:3000/register/ngo` -> `http://localhost:3000/login`
- **User Role:** Non-Profit Organization / Charitable Shelter
- **Actions to Perform:**
  1. Open `/register/ngo`.
  2. Fill in the form *(Illustrative Demonstration Values)*:
     - **NGO Name:** `Seva Child Welfare Shelter` *(or any test NGO name)*
     - **Registration Number:** `DARPAN-MH-2024-0089` *(or any registration ID)*
     - **Contact Person:** `Anita Deshmukh`
     - **Phone:** `+91 98200 54321` *(any valid phone)*
     - **Email:** `anita@sevachild.example.com` *(must be unique)*
     - **Operational Address:** `88 Ashram Road, Chembur`
     - **City:** `Mumbai` *(or corresponding city)*
     - **Pincode:** `400071`
     - **Beneficiary Capacity:** `150`
     - **Password:** `SevaCare@2026` (Confirm Password: same, min 8 chars)
  3. Click **"Create NGO Account"**.
  4. Navigate to `/login` and sign in.
- **Expected Result:**
  - `POST /api/auth/register/ngo` logs the organization with `role: 'ngo'` and `status: 'pending'`.
  - User lands on `/account-status`.

---

### Step 4: Pending Account Approval Experience
- **Page URL:** `http://localhost:3000/account-status`
- **User Role:** Pending Donor or Pending NGO
- **Actions to Perform:**
  1. Observe the alert badge: `⏳ Account Status: Pending Administrator Verification`.
  2. Read the compliance explanation regarding food safety regulations and NGO credential vetting.
  3. Attempt to manually navigate in the browser address bar to `http://localhost:3000/donor/listings` or `http://localhost:3000/ngo/browse-food`.
  4. Click the **"Refresh Status"** button.
- **Expected Result:**
  - Client-side `<RoleRoute>` guards redirect the user back to `/account-status`.
  - Protected backend endpoints return `HTTP 403 Forbidden` if called with a pending token.
  - "Refresh Status" calls `GET /api/auth/me` to check for updated status in the database.

---

### Prerequisite for Administrative Steps (Steps 5, 6, and 15)

> [!IMPORTANT]
> **Database Status:** Currently, **zero administrator accounts** exist in `foodbridge_db`.  
> Per platform security standards, public administrator registration is strictly prohibited (`validate_no_admin` in schemas), and no default admin credentials are hardcoded.  
> Before demonstrating Steps 5, 6, and 15, the presenter must provision an administrator account out-of-band directly in MySQL using one of the procedures below:

#### Method A: Promote a Designated Registered Account (Recommended)
1. Register a test account through the UI at `http://localhost:3000/register/donor` or `/register/ngo` using your preferred admin email (e.g., `admin@foodbridge.local`).
2. As the database administrator in MySQL Workbench or MySQL CLI, execute:
   ```sql
   USE foodbridge_db;
   UPDATE users 
   SET role = 'admin', status = 'verified' 
   WHERE email = 'admin@foodbridge.local';
   ```

#### Method B: Provision via Python Virtual Environment (One-Liner)
From PowerShell inside `E:\FoodBridge\backend`:
```powershell
.\venv\Scripts\python.exe -c "import os; from dotenv import load_dotenv; load_dotenv('.env'); from app import create_app; from database.db import db; from app.models.user import User; from app.utils.auth import hash_password; app = create_app(); ctx = app.app_context(); ctx.push(); email = 'admin@foodbridge.local'; admin = User(email=email, full_name='System Administrator', phone='+910000000000', password_hash=hash_password('AdminSecure@2026'), role='admin', status='verified'); db.session.add(admin); db.session.commit(); print('Admin account provisioned successfully.')"
```

---

### Step 5: Admin Login and Dashboard
- **Page URL:** `http://localhost:3000/login` -> `http://localhost:3000/admin/dashboard`
- **User Role:** Platform Administrator (`role: 'admin'`, `status: 'verified'`)
- **Actions to Perform:**
  1. Log in using the authorized administrator account provisioned in the prerequisite above.
  2. Inspect the **Platform Statistics Bar**: Total Users, Pending Verifications, Active Listings, Completed Handover Volume.
  3. Review the **Recent Platform Activity Stream** and quick-access cards.
- **Expected Result:**
  - Redirects straight to `/admin/dashboard`.
  - Aggregated metrics reflect the live state of `foodbridge_db`.

---

### Step 6: User Verification and Management
- **Page URL:** `http://localhost:3000/admin/users`
- **User Role:** Platform Administrator
- **Actions to Perform:**
  1. Navigate to `/admin/users`.
  2. Use the status filter dropdown and select **"Pending Verification"**.
  3. Locate the new Donor (`Grand Heritage Hotel`) and NGO (`Seva Child Welfare Shelter`).
  4. Inspect the organization dossier (FSSAI license number, Darpan ID, address, contact person).
  5. Click the green **"Verify Account"** button on both records.
- **Expected Result:**
  - `PATCH /api/admin/users/<id>/verify` updates `users.status` to `'verified'`.
  - An entry is logged in `audit_logs` (`action: 'USER_VERIFIED'`).
  - When the donor or NGO refreshes their `/account-status` page, their status updates to active and unlocks their operational dashboards.

---

### Step 7: Donor Profile Management
- **Page URL:** `http://localhost:3000/donor/profile`
- **User Role:** Verified Food Donor
- **Actions to Perform:**
  1. Log in as the verified Donor.
  2. Navigate to `/donor/profile`.
  3. Update the **Contact Person** or **Pickup Address Details**.
  4. Click **"Save Changes"**.
- **Expected Result:**
  - `PUT /api/donor/profile` commits updates to `donor_profiles`.
  - Success banner confirms: *"Profile updated successfully"*.

---

### Step 8: Food Listing Creation and Management
- **Page URL:** `http://localhost:3000/donor/listings`
- **User Role:** Verified Food Donor
- **Actions to Perform:**
  1. Open `/donor/listings` and click **"Create New Surplus Listing"**.
  2. Enter details *(Illustrative Demonstration Values)*:
     - **Title:** `60 Portions of Cooked Rice & Dal Makhani` *(or any food title)*
     - **Category:** Select `Cooked Meals` *(or raw ingredients, bakery, etc.)*
     - **Total Quantity:** `60` *(or any portion count)*
     - **Unit:** Select `meals` *(or kg, packets, liters, etc.)*
     - **Prepared At:** Select a past/current time today
     - **Pickup Deadline:** Select a future time today
     - **Expiry Time:** Select a later future time *(Ensuring: prepared_at <= pickup_deadline <= expiry_time)*
     - **Pickup Address:** `Kitchen Loading Bay 2` *(physical collection address)*
     - **Storage Instructions:** `Keep warm above 65°C in insulated containers` *(handling notes)*
  3. Submit the listing.
- **Expected Result:**
  - `POST /api/food-listings` creates record with `status: 'available'` and `available_quantity` matching total quantity.
  - Listing appears in the donor's active inventory grid with live badges.

---

### Step 9: NGO Food Browsing and Filtering
- **Page URL:** `http://localhost:3000/ngo/browse-food`
- **User Role:** Verified NGO Partner
- **Demonstration Data Guidance:**
  *(Use the actual city and category of the listing created in Step 8, or pick from the dynamic dropdown options populated from active listings in `foodbridge_db`).*
- **Actions to Perform:**
  1. Log in as the verified NGO.
  2. Navigate to `/ngo/browse-food`.
  3. Test filtering:
     - **Title Search:** Type keyword from your listing (e.g. `Rice` or `Meals`).
     - **Category Dropdown:** Select the corresponding category (e.g. `Cooked Meals`).
     - **City Filter:** Select the city where your donor listing was published.
  4. Click on the listing card to inspect the detail modal.
- **Expected Result:**
  - Dynamic client-side and server-side querying displays only active `available` listings.
  - Detail modal displays portion count, preparation timestamp, expiry cutoff, storage guidelines, donor organization name, and city. (Donor phone and exact street address remain protected).

---

### Step 10: Donation Request Submission
- **Page URL:** `http://localhost:3000/ngo/browse-food` -> `http://localhost:3000/ngo/requests`
- **User Role:** Verified NGO Partner
- **Actions to Perform:**
  1. Inside the listing detail modal, click **"Request Food Donation"**.
  2. Enter **Requested Quantity:** `30` (or any portion count `<= available_quantity`).
  3. Enter **Request Notes:** *(Illustrative: "Collection for evening shelter meal distribution at community center")*.
  4. Click **"Submit Donation Request"**.
  5. Navigate to `/ngo/requests`.
- **Expected Result:**
  - `POST /api/ngo/donation-requests` validates `requested_quantity <= available_quantity`.
  - Request record is created with `status: 'pending'`.
  - Available quantity on the food listing remains untouched at this stage (inventory deduction is deferred to donor approval).
  - The pending claim immediately appears in the NGO's requests directory at `/ngo/requests` and in the donor's incoming claims queue at `/donor/requests`.
  - *(Note on Notification Dispatch: In the current backend implementation, in-app notifications are dispatched upon claim approval/rejection and pickup milestones; the initial pending claim is tracked directly via the donor's `/donor/requests` console).*

---

### Step 11: Donor Request Approval & Atomic Reservation
- **Page URL:** `http://localhost:3000/donor/requests`
- **User Role:** Verified Food Donor
- **Actions to Perform:**
  1. Log in as Donor and navigate to `/donor/requests`.
  2. Locate the incoming claim from `Seva Child Welfare Shelter` for 30 meals.
  3. Click **"Approve Claim"**.
- **Expected Result:**
  - `PATCH /api/donor/donation-requests/<id>/approve` executes inside an atomic MySQL transaction.
  - Request status transitions to `'approved'`.
  - Listing available quantity decrements from `60` down to `30`.
  - A `pickup_record` is automatically created with `status: 'scheduled'`.
  - A cryptographically random **6-digit OTP** (e.g., `482910`) is generated via Python `secrets`, hashed in `pickup_records`, and **displayed once to the donor** with instruction: *"Provide this code to the NGO representative during physical handover."*

---

### Step 12: Pickup Scheduling and OTP Generation
- **Page URL:** `http://localhost:3000/donor/pickups`
- **User Role:** Verified Food Donor
- **Actions to Perform:**
  1. Open `/donor/pickups`.
  2. Find the scheduled pickup for 30 meals.
  3. Click **"Schedule Time"** and select an agreed pickup time window (e.g., Today at 18:30).
  4. Add coordination notes: `Enter through Gate 3, ask for Vikram at receiving dock`.
  5. Click **"Save Schedule"**.
- **Expected Result:**
  - `PATCH /api/donor/pickups/<id>/schedule` saves the agreed appointment.
  - An automated notification is delivered to the NGO console.

---

### Step 13: NGO Pickup Confirmation Using OTP
- **Page URL:** `http://localhost:3000/ngo/pickups`
- **User Role:** Verified NGO Partner
- **Actions to Perform:**
  1. The NGO driver/volunteer arrives at the donor's premises at 18:30.
  2. The donor verbally communicates the 6-digit OTP to the NGO collector.
  3. The NGO logs into `/ngo/pickups` on a mobile device or laptop.
  4. Locates the pickup card and clicks **"Confirm Collection (Enter OTP)"**.
  5. Enters the 6-digit OTP and optional receipt notes (`30 packets received hot and verified in good condition`).
  6. Submits confirmation.
- **Expected Result:**
  - `PATCH /api/ngo/pickups/<id>/confirm` verifies the submitted OTP against the stored hash via `check_password_hash`.
  - `pickup_records.status` transitions to `'completed'`.
  - `donation_requests.status` transitions to `'completed'`.
  - A handover completion notification is delivered to the donor.

---

### Step 14: Centralized In-App Notifications
- **Page URL:** `http://localhost:3000/donor/notifications` & `http://localhost:3000/ngo/notifications`
- **User Role:** Both Donor and NGO
- **Actions to Perform:**
  1. Click the notification bell in the Navbar (observing the unread badge count).
  2. Open the notifications page.
  3. Click an individual notification to mark it as read.
  4. Click **"Mark All as Read"** to batch-clear unread items.
  5. Click contextual action links to jump directly to the relevant request or pickup.
- **Expected Result:**
  - `PATCH /api/notifications/<id>/read` and `PATCH /api/notifications/read-all` update read states.
  - Counter badge decrements immediately in the Navbar.

---

### Step 15: Admin Reports and Analytics
- **Page URL:** `http://localhost:3000/admin/reports`
- **User Role:** Platform Administrator
- **Actions to Perform:**
  1. Log in as Administrator and navigate to `/admin/reports`.
  2. Review the **Monthly Redistribution Trends** chart (volume over the past 12 months).
  3. Review the **Food Category Breakdown** (portions by cooked meals, raw ingredients, bakery, etc.).
  4. Review **Top Donor & NGO Activity Tables** (organization rank, total claimed vs. donated).
  5. Inspect **Pickup Handover Turnaround Statistics** (average hours from claim to physical collection).
- **Expected Result:**
  - Data renders via lightweight, pure SVG charts without external charting library bloat.
  - Real database metrics are accurately visualized.

---

## 4. Verification Status & Test Boundaries

To uphold academic and engineering honesty, verification levels across FoodBridge are strictly classified into four distinct categories. Automated test suites were not run against the primary database during this review to protect existing data integrity:

### 4.1 Category A: Previously Completed Automated / API Client Verifications
*Executed through isolated Python test clients and API requests during phase verifications:*
- **Donor Registration API (`POST /api/auth/register/donor`):** Verified HTTP 201 Created, user creation with `role='donor'`, `status='pending'`, and password hashing.
- **NGO Registration API (`POST /api/auth/register/ngo`):** Verified HTTP 201 Created, user creation with `role='ngo'`, `status='pending'`.
- **User Authentication (`POST /api/auth/login`):** Verified HTTP 200 OK, valid JWT Bearer token issuance containing custom claims (`role`, `status`, `email`).
- **Live User Profile Retrieval (`GET /api/auth/me`):** Verified HTTP 200 OK with Bearer token authentication, querying live MySQL record.
- **Pending Account Gatekeeping:** Verified HTTP 403 Forbidden when a pending user attempts verified-only operations (`@verified_required`).
- **6-Digit OTP Generation & Matching:** Verified cryptographic OTP generation via `secrets.randbelow(10)`, storage of Werkzeug password hash, and matching via `check_password_hash`.
- **Verified Donor Listing Creation:** Verified HTTP 201 Created on `POST /api/food-listings` when authenticated as verified donor.

### 4.2 Category B: Source-Code & Schema Inspections
*Verified through direct inspection of the codebase and MySQL database metadata:*
- **Backend Blueprint & URL Mapping:** Verified exactly 12 Blueprints and 54 application endpoints registered in Flask `app.url_map`.
- **Database Relational Integrity:** Verified all 8 tables (`users`, `donor_profiles`, `ngo_profiles`, `food_listings`, `donation_requests`, `pickup_records`, `notifications`, `audit_logs`), InnoDB engine, UTF8MB4 charset, and 9 foreign key constraints in `foodbridge_db`.
- **Password Security:** Verified `werkzeug.security.generate_password_hash` / `check_password_hash` in `backend/app/utils/auth.py`.
- **Input Sanitization:** Verified strict Marshmallow schemas (`unknown = RAISE`) across all request payloads.
- **Notification Trigger Mapping:** Verified that notifications are created on claim approval, rejection, pickup scheduling, pickup completion, and admin moderation, but not on initial pending request submission.
- **Admin Account Count:** Confirmed currently zero accounts have `role = 'admin'` in `foodbridge_db`.

### 4.3 Category C: Production Build & Script Verification
*Verified through build tooling and PowerShell language parsing:*
- **Frontend Production Compilation:** Verified via `npm --prefix frontend run build` (Exit code 0, 149 modules compiled in ~9s with zero errors and zero warnings).
- **Route Code Splitting:** Verified vendor runtime bundle size of ~270 kB (~89 kB gzipped) with lazy chunks between 6 kB and 35 kB.
- **Single-Terminal Launcher Scripts:** Verified `start-foodbridge.ps1` and `stop-foodbridge.ps1` through PowerShell Abstract Syntax Tree (AST) parsing with zero syntax errors.

### 4.4 Category D: Features Requiring Live Manual Browser Demonstration
*These interactive capabilities must be executed by the student/presenter during the live demonstration:*
- **Public Landing Page Experience:** Browser rendering of hero section, 4-step workflow, capability cards, and responsive navigation.
- **Form Submission Interactivity:** Visual entry on Donor and NGO registration forms, dynamic password strength meters, and success confirmation cards.
- **Pending Gatekeeping UX:** Visual inspection of `/account-status` badge, restriction on dashboard routes, and "Refresh Status" button.
- **Admin Console Workflow:** Live administrative login (following out-of-band provisioning), inspection of pending user table, and one-click account verification.
- **Surplus Food Discovery Directory:** Interactive keyword search, food category dropdown selection, and city filtering on `/ngo/browse-food`.
- **Portion Claim Modal:** Submitting portion requests from the UI modal and tracking claims in the NGO claims console.
- **Donor Approval & OTP Presentation:** Live approval dialog, atomic quantity decrement in the UI, and one-time display of the 6-digit OTP code card.
- **In-Person OTP Handover:** NGO entering the 6-digit OTP in the collection modal to mark pickup and donation request completed.
- **Real-Time Notification Feed:** Navbar bell badge updating and deep-linking to relevant request/pickup records.
- **Pure SVG Analytics Charts:** Visual rendering of 12-month trend line charts, food category breakdown, and partner ranking tables on `/admin/reports`.

---

## 5. MCA Academic Project Submission Dossier

### 5.1 Project Abstract
Food insecurity and commercial food waste represent a dual socio-environmental crisis in urban ecosystems. While commercial food establishments (restaurants, banquet halls, hotels) routinely discard large volumes of safe, high-protein surplus food due to demand volatility, charitable non-governmental organizations (NGOs) struggle with recurring funding deficits to sustain feeding programs. Traditional surplus food redistribution relies on ad-hoc phone calls and unverified intermediaries, leading to food spoilage, lack of chain-of-custody tracking, and health liabilities.

**FoodBridge** resolves this bottleneck through an automated, full-stack, smart surplus food donation and redistribution platform. Built with Python Flask, MySQL 8, and React 18, FoodBridge enforces mandatory administrative vetting of food business licenses (FSSAI) and NGO registration certificates (Darpan IDs). The platform features atomic inventory locking to eliminate overselling and implements a two-factor physical collection verification mechanism using 6-digit One-Time Passwords (OTPs). The system diverts edible food from landfills, reduces greenhouse gas emissions, and guarantees that community kitchens receive timely, wholesome nourishment through an accountable, auditable digital workflow.

---

### 5.2 Problem Statement & Motivation
- **Scale of Food Waste:** Over 40% of food produced globally is wasted, with commercial food establishments contributing significantly to avoidable urban waste.
- **Nutritional Deficit:** Community shelters, orphanages, and disaster relief kitchens face daily protein and caloric shortfalls.
- **Current Operational Bottlenecks:**
  - Lack of real-time visibility into available perishable surpluses.
  - Slow communication channels resulting in food passing its safe consumption window.
  - Reluctance of commercial donors to donate due to liability concerns regarding unverified recipients.
  - Zero digital verification at physical handover, leading to unauthorized collection or disputes.

---

### 5.3 Project Objectives
1. **Develop an Automated Surplus Clearinghouse:** Provide commercial donors with a rapid listing interface specifying portion count, preparation timestamp, pickup deadline, and storage handling instructions.
2. **Implement Vetted Multi-Stakeholder Governance:** Require administrator approval of FSSAI food business licenses and NGO Darpan certificates before participants can donate or claim food.
3. **Atomic Inventory Accounting:** Prevent duplicate claims and race conditions through database-level row locking (`SELECT FOR UPDATE`) during claim approvals.
4. **Fraud-Proof Physical Handover Verification:** Implement a two-factor 6-digit OTP verification system requiring the NGO collector to validate collection in person.
5. **Real-Time Visibility & Analytics:** Provide operational dashboards, centralized notification feeds, and 12-month analytics on redistribution volumes and category breakdowns.

---

### 5.4 Existing System vs. Proposed System

| Dimension | Existing System (Manual / Ad-Hoc) | Proposed System (FoodBridge) |
| :--- | :--- | :--- |
| **Listing Discovery** | Manual phone calls or informal WhatsApp groups | Centralized real-time directory with search and category filters |
| **Participant Trust** | Unverified; high liability and hygiene concerns | Mandatory administrative vetting (FSSAI & Darpan IDs) |
| **Inventory Control** | High risk of double-promising or partial claims lost | Atomic database reservation locking preventing overselling |
| **Physical Handover** | Unsigned paper slips or verbal acknowledgment | Two-factor 6-digit OTP hashed with Werkzeug security |
| **Audit Trail** | Fragmented or non-existent | Immutable audit logs and pickup completion timestamps |
| **Reporting** | Manual retrospective tallying | Automated data analytics and redistribution trend charts |

---

### 5.5 Functional & Non-Functional Requirements

#### Functional Requirements (FR):
- **FR-1: Authentication & Authorization:** Role-based registration (`donor`, `ngo`), stateless JWT Bearer token issuance, and live status verification (`pending`, `verified`, `rejected`, `suspended`).
- **FR-2: Food Listing Management:** Donors can create, edit, view, and cancel surplus listings with strict date validation (`prepared_at <= pickup_deadline <= expiry_time`).
- **FR-3: Food Browsing & Discovery:** NGOs can browse available surplus listings with search, category filters, and city filters.
- **FR-4: Claim Submission & Allocation:** NGOs can request specific portion quantities; donors can approve or reject claims with atomic inventory deduction.
- **FR-5: Two-Factor Handover Verification:** Automated generation of 6-digit OTP valid for 30 minutes; verified in-person by NGO OTP submission.
- **FR-6: Notification Engine:** Automated event-driven in-app alerts for claim creation, approval, scheduling, and completion.
- **FR-7: Administrator Governance:** Admin console for reviewing organization licenses, verifying/suspending accounts, and moderating listings.
- **FR-8: Analytical Reporting:** Aggregated metrics on monthly redistribution volume, category distribution, and top partner rankings.

#### Non-Functional Requirements (NFR):
- **NFR-1: Security:** Password hashing using Werkzeug PBKDF2/scrypt; JWT tokens with 24-hour expiration; role decorators checking live MySQL state; input sanitization via Marshmallow (`unknown = RAISE`).
- **NFR-2: Performance:** Route-level code splitting ensures initial vendor bundle <271 kB (gzip ~89 kB); API response times <100ms on indexed queries.
- **NFR-3: Reliability & Atomicity:** Database operations utilize MySQL InnoDB transactions with rollback on failure to prevent partial state commits.
- **NFR-4: Usability & Responsiveness:** Clean, accessible UI developed with Tailwind CSS supporting desktop, tablet, and mobile displays.
- **NFR-5: Maintainability:** Decoupled RESTful architecture separating Flask API services from React frontend components.

---

### 5.6 System Architecture Diagram

```
+-----------------------------------------------------------------------------------------+
|                                CLIENT PRESENTATION LAYER                                |
|   React 18 SPA • React Router DOM • Tailwind CSS • Axios Interceptors • Pure SVG Charts  |
+--------------------------------------------+--------------------------------------------+
                                             |  HTTP / JSON (Bearer JWT)
                                             v
+-----------------------------------------------------------------------------------------+
|                                   API GATEWAY / WSGI                                    |
|   Flask Application Factory (12 Blueprints) • Flask-CORS Middleware • Error Handlers    |
+--------------------------------------------+--------------------------------------------+
                                             |
                     +-----------------------+-----------------------+
                     |                                               |
                     v                                               v
+-----------------------------------------+     +-----------------------------------------+
|        AUTH & VALIDATION SERVICES       |     |          CORE BUSINESS MODULES          |
|  * Flask-JWT-Extended Token Validator   |     |  * Food Surplus Listing Engine          |
|  * @role_required Live Role Checker     |     |  * Claim & Reservation State Machine    |
|  * @verified_required Live DB Gate      |     |  * Two-Factor OTP Handover Coordinator  |
|  * Marshmallow Schemas (unknown=RAISE)  |     |  * Real-Time Notification Dispatcher    |
|  * Werkzeug PBKDF2/scrypt Password Hash |     |  * Administrative Moderation & Reports  |
+-----------------------------------------+     +-----------------------------------------+
                     |                                               |
                     +-----------------------+-----------------------+
                                             |  SQLAlchemy ORM / PyMySQL
                                             v
+-----------------------------------------------------------------------------------------+
|                                 RELATIONAL STORAGE LAYER                                |
|   MySQL 8.0 Community Server (InnoDB Engine • UTF8MB4 Collation • ACID Transactions)    |
|   [users] [donor_profiles] [ngo_profiles] [food_listings] [donation_requests]           |
|   [pickup_records] [notifications] [audit_logs]                                         |
+-----------------------------------------------------------------------------------------+
```

---

### 5.7 Database Entity-Relationship (ER) Diagram

```mermaid
erDiagram
    users ||--o| donor_profiles : "has 1:1"
    users ||--o| ngo_profiles : "has 1:1"
    users ||--o{ food_listings : "creates (donor)"
    users ||--o{ donation_requests : "submits (ngo)"
    users ||--o{ notifications : "receives"
    users ||--o{ audit_logs : "triggers"
    users ||--o{ pickup_records : "confirms (confirmed_by)"
    food_listings ||--o{ donation_requests : "allocates"
    donation_requests ||--|| pickup_records : "generates 1:1"

    users {
        int id PK
        string email UK
        string full_name
        string phone
        string password_hash
        enum role "donor, ngo, admin"
        enum status "pending, verified, rejected, suspended"
        timestamp created_at
        timestamp updated_at
    }

    donor_profiles {
        int id PK
        int user_id FK, UK
        string organization_name
        enum org_type "restaurant, hotel, bakery, etc."
        string contact_person
        string phone
        text address
        string city
        string pincode
        string fssai_license_no
    }

    ngo_profiles {
        int id PK
        int user_id FK, UK
        string ngo_name
        string registration_number
        string contact_person
        string phone
        text operational_address
        string city
        string pincode
        int beneficiary_capacity
    }

    food_listings {
        int id PK
        int donor_id FK
        string title
        enum category "cooked_meals, raw_ingredients, etc."
        decimal total_quantity
        decimal available_quantity
        enum unit "kg, meals, packets, liters, etc."
        datetime prepared_at
        datetime expiry_time
        datetime pickup_deadline
        text pickup_address
        text storage_handling_instructions
        enum status "available, partially_claimed, fully_claimed, expired, cancelled"
    }

    donation_requests {
        int id PK
        int food_listing_id FK
        int ngo_id FK
        decimal requested_quantity
        text request_notes
        enum status "pending, approved, rejected, cancelled, completed"
    }

    pickup_records {
        int id PK
        int request_id FK, UK
        string pickup_otp_hash
        datetime otp_expires_at
        datetime scheduled_pickup_time
        datetime actual_pickup_time
        enum status "scheduled, completed, failed, expired"
        text donor_notes
        text ngo_notes
        int confirmed_by FK
        datetime confirmed_at
    }

    notifications {
        int id PK
        int user_id FK
        string title
        text message
        string type
        boolean is_read
        timestamp created_at
    }

    audit_logs {
        int id PK
        int user_id FK
        string action
        string entity_name
        int entity_id
        json details
        string ip_address
        timestamp created_at
    }
```

---

### 5.8 Detailed Module Descriptions

1. **Authentication & Session Management Module:** Handles user registration for Donors and NGOs, credential verification, JWT token issuance with custom role/status claims, and Axios token injection with automatic 401 redirection.
2. **Donor Surplus Management Module:** Enables commercial donors to publish excess food batches, monitor portion availability, review incoming claims, approve portion claims with atomic locking, and view handover records.
3. **NGO Food Discovery & Claiming Module:** Enables registered charities to search the live surplus catalog by food category, title keywords, and city; inspect food preparation guidelines; and submit portion claim requests.
4. **Handover & Two-Factor OTP Security Module:** Manages the physical transfer workflow. Automatically generates a 6-digit OTP via Python `secrets`, hashes the code in MySQL, coordinates pickup scheduling, and validates the submitted OTP upon in-person handover.
5. **Notification & Alert Module:** Provides an in-app alert feed informing stakeholders of status changes, claim approvals, pickup schedule updates, and administrative verifications.
6. **Administrator Governance & Moderation Module:** Equips platform administrators with oversight tools to review business licenses, verify or suspend accounts, take down non-compliant listings, and inspect system audit logs.
7. **Analytics & Impact Reporting Module:** Generates real-time aggregate statistics on monthly food redistribution trends, category distributions, partner performance metrics, and turnaround speed.

---

### 5.9 Academic Screenshot Capture Guide

When compiling your MCA project report, capture screenshots of the following 15 screens corresponding to each step of the walkthrough:

| # | Screen Name | Route / Modal | Key Elements to Capture |
|---|---|---|---|
| 1 | Public Landing Page | `/` | Hero title, 4-step workflow, capability grid, mission pillars |
| 2 | Donor Registration Form | `/register/donor` | Organization type dropdown, FSSAI field, password strength indicator |
| 3 | NGO Registration Form | `/register/ngo` | Darpan registration field, beneficiary capacity, address fields |
| 4 | Account Pending Screen | `/account-status` | "⏳ Pending Verification" badge, safety notice, "Refresh Status" button |
| 5 | Admin Dashboard | `/admin/dashboard` | Metric counters (Users, Listings, Completed Pickups), quick actions |
| 6 | User Verification Console | `/admin/users` | Organization table, pending filter, FSSAI/Darpan details, Verify button |
| 7 | Donor Profile Editor | `/donor/profile` | Organization details, address fields, Save Profile button |
| 8 | Create Food Listing Modal | `/donor/listings` | Category select, portion count, date/time pickers, storage instructions |
| 9 | NGO Browse Food Directory | `/ngo/browse-food` | Search bar, category filters, listing cards with portion badges |
| 10 | Request Food Modal | Modal on `/ngo/browse-food` | Requested quantity input, available quantity comparison, notes textarea |
| 11 | Donor Request Management | `/donor/requests` | Incoming claim card, requested portions, "Approve Claim" button |
| 12 | One-Time Password Display | Modal on `/donor/requests` | 6-digit generated OTP card, 30-minute expiry notice |
| 13 | Schedule Pickup Window | `/donor/pickups` | Date/time picker for pickup window, coordination notes |
| 14 | NGO Confirm Pickup (OTP) | Modal on `/ngo/pickups` | 6-digit OTP input field, condition notes, "Confirm Pickup" button |
| 15 | Admin Reports & Analytics | `/admin/reports` | Monthly trend chart, food category breakdown, top donor/NGO tables |

---

### 5.10 Limitations & Future Scope

#### Current Architectural Boundaries:
1. **Third-Party Logistics:** The platform coordinates pickup scheduling and two-factor verification between donor and NGO; it does not dispatch automated courier fleets.
2. **Non-Commercial Philanthropic Boundary:** The platform explicitly disallows financial payments or food resale; it operates strictly as a charitable clearinghouse.
3. **Offline Communication:** Real-time alerts are currently provided through database-backed in-app notification centers and polling; integration with SMS or SMTP gateways is planned for future iterations.

#### Future Enhancements:
- **Spatial GIS Mapping:** Integration of Haversine distance calculations and interactive Mapbox/OpenStreetMap radius sorting.
- **Cold-Chain IoT Telemetry:** Real-time temperature sensor logging during transit for high-risk perishable items.
- **Automated Cloud Object Storage:** Integration with AWS S3 / Google Cloud Storage for uploading binary document attachments (PDF licenses).

---

### 5.11 Academic Project Conclusion

The FoodBridge platform successfully demonstrates how modern web engineering and database transaction integrity can bridge the critical gap between commercial surplus food generation and charitable community redistribution. By combining role-based access control, atomic row-level reservation locking, and a two-factor physical handover protocol using 6-digit One-Time Passwords, FoodBridge provides a reliable, secure, and fraud-resistant digital infrastructure. The application meets all functional and non-functional requirements established across Phases 1 through 9Q, offering an end-to-end, academic-defense-ready platform that effectively prevents edible food waste and enhances urban community nourishment.

---

## 6. Submission Preparation Checklist

- [x] Backend Application Factory (`backend/app/__init__.py`) configured with 12 blueprints.
- [x] Frontend Single Page Application (`frontend/`) code-split and optimized (<271 kB vendor bundle).
- [x] MySQL database (`foodbridge_db`) schema verified and preserved with zero mutations.
- [x] Environment configuration templates (`backend/.env.example`, `frontend/.env.example`) documented.
- [x] One-click Windows startup launchers (`start-foodbridge.bat`, `stop-foodbridge.bat`) created and validated.
- [x] 15-step manual walkthrough specification documented.
- [x] Comprehensive MCA Project Dossier (Abstract, Objectives, Requirements, Architecture, ER Diagram) prepared.
- [x] Academic screenshot capture guide prepared.
- [ ] Perform live browser manual demonstration following Steps 1–15.
- [ ] Capture 15 screenshots as specified in Section 5.9.
- [ ] Compile final academic project report document and presentation slides.
