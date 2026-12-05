# FoodBridge – Smart Surplus Food Donation and Redistribution Management System

FoodBridge is a comprehensive full-stack enterprise web application engineered to bridge the gap between commercial surplus food donors (restaurants, hotels, caterers, bakeries, supermarkets) and verified non-governmental organizations (charities, orphanages, community shelters).

The platform prevents edible food waste, enhances community food security, and guarantees an accountable chain of custody using cryptographically verified physical handovers.

---

## Table of Contents

1. [Project Overview & Objectives](#1-project-overview--objectives)
2. [Problem Statement](#2-problem-statement)
3. [Main Features](#3-main-features)
4. [User Roles and Permissions](#4-user-roles-and-permissions)
5. [Technology Stack](#5-technology-stack)
6. [System Architecture](#6-system-architecture)
7. [Database Overview & Schema](#7-database-overview--schema)
8. [Project Folder Structure](#8-project-folder-structure)
9. [Prerequisites](#9-prerequisites)
10. [Local Development Setup (Windows / Cross-Platform)](#10-local-development-setup-windows--cross-platform)
    - [MySQL Database Setup](#mysql-database-setup)
    - [Backend Setup (Flask)](#backend-setup-flask)
    - [Frontend Setup (React + Vite)](#frontend-setup-react--vite)
11. [Environment Variable Configuration](#11-environment-variable-configuration)
12. [Running the Application](#12-running-the-application)
13. [API Endpoints Overview](#13-api-endpoints-overview)
14. [Core Workflows](#14-core-workflows)
15. [Security & Compliance Architecture](#15-security--compliance-architecture)
16. [Deployment Guidance](#16-deployment-guidance)
17. [Known Limitations & Scope Boundaries](#17-known-limitations--scope-boundaries)

---

## 1. Project Overview & Objectives

FoodBridge facilitates the direct, scheduled transfer of edible surplus food from commercial kitchens to verified non-profit organizations.

### Primary Objectives:
- **Zero Food Waste**: Eliminate commercial food disposal by matching surplus batches with community kitchens before expiration.
- **Nutritional Empowerment**: Supply high-protein, wholesome meals directly to shelters, children's homes, and community feeding programs.
- **Verified Trust Network**: Enforce strict administrative vetting of food business licenses (e.g. FSSAI) and NGO registration certificates (e.g. Darpan IDs).
- **Fraud-Proof Handover**: Prevent unauthorized interception and diversion through a two-factor physical collection process using 6-digit One-Time Passwords (OTP).
- **Atomic Quantity Accounting**: Maintain rigorous inventory locks to avoid over-claiming or duplicate claims.

---

## 2. Problem Statement

Commercial food establishments discard tons of edible, safe, high-quality food daily due to demand fluctuations, banqueting surpluses, and aesthetic overproduction. Concurrently, local non-profits face recurring resource deficits when providing meals to vulnerable populations.

Traditional manual food recovery faces significant bottlenecks:
- Lack of real-time visibility into perishable surplus batches.
- Slow communication channels resulting in food expiring before collection.
- Unverified participants, leading to health hazards and liability concerns.
- Absence of chain-of-custody tracking, creating mistrust between donors and collectors.

FoodBridge provides an automated, secure digital framework that resolves these structural challenges.

---

## 3. Main Features

- **Public Information Portal**: Mission-driven landing page explaining the 4-step recovery pipeline, core impact pillars, and registration pathways.
- **Role-Based Authentication**: Registration endpoints for Donors and NGOs, JWT-based authentication, and administrative vetting workflows.
- **Donor Food Listing Management**: Listing creation, category classification, storage/temperature specifications, image URLs, and cancellation.
- **NGO Food Discovery Directory**: Real-time browsing directory with title search, category filtering, city filtering, and available portion visibility.
- **Donation Request & Claim Console**: Claim portion management, reservation locks, approval queues, and request status tracking.
- **Physical Pickup Coordination & OTP Handover**: Scheduling pickup appointment windows and confirming collection using 6-digit One-Time Passwords (OTP).
- **Real-Time Notification Center**: Instant lifecycle notifications for claims, approvals, pickup coordination, and administrative alerts.
- **Admin Dashboard & User Management**: Administrative oversight with platform metrics, credential verification (`verify`/`reject`), and account management (`suspend`/`reactivate`).
- **Listing Moderation**: Moderation of food listings with mandatory audit reasoning.
- **Platform Analytics & Reporting**: Monthly trends, food category volume breakdowns, organization activity, and pickup turnaround analytics.

---

## 4. User Roles and Permissions

| Role | Default Status | Allowed Capabilities |
| :--- | :--- | :--- |
| **Food Donor** | `pending` | Can publish surplus food listings, manage organization profile, review incoming NGO claim requests (`approve`/`reject`), schedule pickup windows, and share collection OTP with the NGO during handover. Requires administrator verification before listings become publicly active. |
| **NGO Partner** | `pending` | Can browse available surplus food directory, request specific quantities, track request statuses, receive OTP in person at collection, and submit OTP to confirm physical pickup. Requires administrator verification before claims can be submitted. |
| **Administrator** | `verified` | Has access to platform statistics, user management directory (`verify`/`reject`/`suspend`/`reactivate`), listing moderation, audit logs, and analytical reports. Cannot be suspended or modified through public user endpoints. |

### Account Lifecycle Statuses (`user_status_enum`):
- `pending`: Newly registered account awaiting administrative credential review.
- `verified`: Approved account with full operational access to donate or claim food.
- `rejected`: Application denied due to invalid licensing or documentation.
- `suspended`: Account temporarily or permanently blocked from creating listings or claims.

---

## 5. Technology Stack

### Frontend:
- **Framework**: React 18 (`^18.3.1`)
- **Build Tool**: Vite 6 (`^6.2.0`)
- **Routing**: React Router DOM 7 (`^7.18.6`) with `React.lazy()` dynamic code splitting
- **Styling**: Tailwind CSS 3 (`^3.4.17`)
- **HTTP Client**: Axios (`^1.7.9`) with centralized request/response interceptors
- **Visualizations**: Custom pure SVG charts (Zero external heavy charting dependencies)

### Backend:
- **Framework**: Python 3.10+ / Flask (`^3.0.0`)
- **Database ORM**: Flask-SQLAlchemy 3.1+ / SQLAlchemy with PyMySQL
- **Authentication**: Flask-JWT-Extended (`^4.6.0`) with single Bearer access tokens (claims: `role`, `status`, `email`)
- **Password Security**: Werkzeug Security (`generate_password_hash`, `check_password_hash` with PBKDF2/scrypt and automatic salting)
- **Serialization & Validation**: Marshmallow 3 with strict `unknown = RAISE` schemas
- **CORS Handling**: Flask-CORS (`^4.0.0`)

### Database:
- **RDBMS**: MySQL 8.0+
- **Charset**: `utf8mb4` with `utf8mb4_unicode_ci` collation
- **Driver**: `pymysql`

---

## 6. System Architecture

```
┌─────────────────────────────────────────────────────────────┐
│                       Client Browser                        │
│   React 18 SPA (Vite) • Tailwind CSS • Code-Split Routes     │
│   Token Storage: localStorage ('foodbridge_token')          │
└──────────────────────────────┬──────────────────────────────┘
                               │  HTTPS / JSON (JWT Bearer)
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                    Flask Backend (WSGI)                     │
│  ├── 12 Registered Blueprints (54 Application Routes)       │
│  ├── Live DB Auth Guard: @role_required, @verified_required │
│  ├── Schemas: Marshmallow Validation (unknown=RAISE)        │
│  └── Services: OTP Generator (secrets), Audit Logging       │
└──────────────────────────────┬──────────────────────────────┘
                               │  SQLAlchemy / PyMySQL
                               ▼
┌─────────────────────────────────────────────────────────────┐
│                       MySQL 8 Database                      │
│  ├── users, donor_profiles, ngo_profiles, food_listings     │
│  ├── donation_requests, pickup_records, notifications       │
│  └── audit_logs (Immutable History)                         │
└─────────────────────────────────────────────────────────────┘
```

---

## 7. Database Overview & Schema

The primary application database is `foodbridge_db`.

### Tables and Relationships:

1. **`users`**
   - Core identity record for Donors, NGOs, and Administrators.
   - Key Columns: `id`, `email`, `full_name`, `phone`, `password_hash`, `role` (`donor`, `ngo`, `admin`), `status` (`pending`, `verified`, `rejected`, `suspended`), `created_at`, `updated_at`.
2. **`donor_profiles`**
   - Business details for food donors (`user_id` FK → `users.id`, 1:1).
   - Key Columns: `user_id`, `organization_name`, `org_type`, `contact_person`, `phone`, `address`, `city`, `pincode`, `fssai_license_no`.
3. **`ngo_profiles`**
   - Non-profit certification details (`user_id` FK → `users.id`, 1:1).
   - Key Columns: `user_id`, `ngo_name`, `registration_number`, `contact_person`, `phone`, `operational_address`, `city`, `pincode`, `beneficiary_capacity`.
4. **`food_listings`**
   - Surplus food donations (`donor_id` FK → `users.id`).
   - Key Columns: `id`, `donor_id`, `title`, `category` (`food_category_enum`), `total_quantity`, `available_quantity`, `unit` (`food_unit_enum`), `prepared_at`, `expiry_time`, `pickup_deadline`, `pickup_address`, `storage_handling_instructions`, `image_url`, `status` (`available`, `partially_claimed`, `fully_claimed`, `expired`, `cancelled`), `created_at`, `updated_at`.
5. **`donation_requests`**
   - Portion claims submitted by NGOs (`food_listing_id` FK → `food_listings.id`, `ngo_id` FK → `users.id`).
   - Key Columns: `id`, `food_listing_id`, `ngo_id`, `requested_quantity`, `request_notes`, `status` (`pending`, `approved`, `rejected`, `cancelled`, `completed`), `created_at`, `updated_at`.
6. **`pickup_records`**
   - Physical handover tracking and OTP verification (`request_id` FK → `donation_requests.id`, 1:1).
   - Key Columns: `id`, `request_id`, `pickup_otp_hash`, `otp_expires_at`, `scheduled_pickup_time`, `actual_pickup_time`, `status` (`scheduled`, `completed`, `failed`, `expired`), `donor_notes`, `ngo_notes`, `confirmed_by`, `confirmed_at`, `created_at`, `updated_at`.
7. **`notifications`**
   - In-app alerts for users (`user_id` FK → `users.id`).
   - Key Columns: `id`, `user_id`, `title`, `message`, `type` (`donation_request`, `pickup`, `general`), `is_read`, `created_at`.
8. **`audit_logs`**
   - Security and administrative moderation history (`user_id` FK → `users.id`).
   - Key Columns: `id`, `user_id`, `action`, `entity_name`, `entity_id`, `details` (JSON), `ip_address`, `created_at`.

---

## 8. Project Folder Structure

```
FoodBridge/
├── backend/
│   ├── app/
│   │   ├── __init__.py               # Flask app factory, CORS, JWT error loaders (12 blueprints)
│   │   ├── models/                   # SQLAlchemy models (User, Profile, Listing, AuditLog, etc.)
│   │   ├── routes/                   # Blueprints (auth, donor, ngo, admin, reports, etc.)
│   │   ├── schemas/                  # Marshmallow validation schemas (unknown=RAISE)
│   │   └── utils/                    # Auth decorators (live DB check), token helpers
│   ├── database/
│   │   ├── db.py                     # Database engine, connection URIs, test isolation assertion
│   │   └── schema.sql                # Complete MySQL DDL schema definitions
│   ├── tests/                        # Unit and integration test suites
│   ├── requirements.txt              # Backend Python dependencies
│   ├── run.py                        # Backend application entry point
│   ├── .env.example                  # Backend environment template
│   └── .env                          # Local private configuration (git-ignored)
├── frontend/
│   ├── src/
│   │   ├── components/               # Common UI (Navbar, Sidebar, Footer, Modals, Spinners)
│   │   ├── context/                  # AuthContext, NotificationContext
│   │   ├── hooks/                    # useAuth, useNotifications
│   │   ├── layouts/                  # PublicLayout, DonorLayout, NgoLayout, AdminLayout
│   │   ├── pages/
│   │   │   ├── common/               # LandingPage, NotFoundPage, AccountStatusPage
│   │   │   ├── auth/                 # LoginPage, DonorRegisterPage, NgoRegisterPage
│   │   │   ├── donor/                # Donor dashboard, listings, requests, pickups, profile
│   │   │   ├── ngo/                  # NGO dashboard, food browsing, requests, pickups, profile
│   │   │   └── admin/                # Admin metrics, user directory, listing moderation, reports
│   │   ├── routes/                   # AppRoutes (lazy-loaded), ProtectedRoute, RoleRoute
│   │   ├── services/                 # Centralized Axios API services
│   │   └── utils/                    # Constants, role definitions, formatting helpers
│   ├── package.json                  # Frontend dependencies and scripts
│   ├── tailwind.config.js            # Tailwind CSS styling design tokens
│   ├── vite.config.js                # Vite development server and build configuration
│   ├── .env.example                  # Frontend environment template
│   └── .env                          # Local private frontend configuration
├── docs/                             # Phase-by-phase architectural specifications (1–9Q)
├── .gitignore                        # Root git exclusion rules
└── README.md                         # Primary project documentation
```

---

## 9. Prerequisites

Ensure the following runtimes are installed on your system:
- **Python**: Version 3.10, 3.11, or 3.12 (`python --version`)
- **Node.js**: Version 18.x or 20.x (`node --version`)
- **Package Manager**: npm (`npm --version`)
- **Database Server**: MySQL 8.0+ running locally on port `3306`

---

## 10. Local Development Setup (Windows / Cross-Platform)

### MySQL Database Setup

1. Start your local MySQL service (e.g. via MySQL Workbench, XAMPP, or Windows Services).
2. Connect to MySQL as an administrative user and execute:
   ```sql
   CREATE DATABASE IF NOT EXISTS foodbridge_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   CREATE DATABASE IF NOT EXISTS foodbridge_test_db CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
   ```
3. Initialize the schema using the provided DDL script:
   ```bash
   mysql -u root -p foodbridge_db < backend/database/schema.sql
   ```

### Backend Setup (Flask)

1. Open a terminal in `E:\FoodBridge\backend`:
   ```bash
   cd backend
   ```
2. Create and activate a Python virtual environment:
   ```powershell
   # Windows PowerShell:
   python -m venv venv
   .\venv\Scripts\Activate.ps1

   # Linux / macOS:
   python3 -m venv venv
   source venv/bin/activate
   ```
3. Install backend dependencies:
   ```bash
   pip install -r requirements.txt
   ```
4. Copy environment configuration:
   ```bash
   cp .env.example .env
   ```
   *Edit `.env` to supply your MySQL root password if one is set.*

### Frontend Setup (React + Vite)

1. Open a terminal in `E:\FoodBridge\frontend`:
   ```bash
   cd frontend
   ```
2. Install npm dependencies:
   ```bash
   npm install
   ```
3. Copy environment configuration:
   ```bash
   cp .env.example .env
   ```

---

## 11. Environment Variable Configuration

### Backend (`backend/.env`):
```ini
FLASK_APP=run.py
FLASK_ENV=development
FLASK_DEBUG=1
PORT=5000
SECRET_KEY=replace-with-a-secure-random-secret-key-in-production
JWT_SECRET_KEY=replace-with-a-secure-jwt-secret-in-production
JWT_ACCESS_TOKEN_EXPIRES_HOURS=24
CLIENT_ORIGIN=http://localhost:3000
DB_HOST=localhost
DB_PORT=3306
DB_USER=root
DB_PASSWORD=
DB_NAME=foodbridge_db
TEST_DB_NAME=foodbridge_test_db
```

### Frontend (`frontend/.env`):
```ini
VITE_API_BASE_URL=http://localhost:5000/api
```

---

## 12. Running the Application

### Start the Backend Server:
From `backend/` with the virtual environment activated:
```bash
python run.py
```
- Endpoint: `http://localhost:5000`
- Health check: `http://localhost:5000/api/health`

### Start the Frontend Server:
From `frontend/` in a second terminal:
```bash
npm run dev
```
- Web Application: `http://localhost:3000`

---

## 13. API Endpoints Overview

The backend registers 12 Blueprints containing 54 application endpoints:

| Blueprint | Route Prefix | Main Operations |
| :--- | :--- | :--- |
| **Health** | `/api` | `GET /health` |
| **Auth** | `/api/auth` | `POST /register/donor`, `POST /register/ngo`, `POST /login`, `GET /me` (plus 4 role verification test endpoints) |
| **Donor Profile** | `/api/donor/profile` | `GET /profile`, `PUT /profile` |
| **Food Listings** | `/api/food-listings` | `POST /`, `GET /my-listings`, `GET /<id>`, `PUT /<id>`, `PATCH /<id>/cancel` |
| **NGO Profile** | `/api/ngo/profile` | `GET /profile`, `PUT /profile` |
| **NGO Food Listings** | `/api/ngo/food-listings` | `GET /` (with title, category, city filters), `GET /<id>` |
| **NGO Requests** | `/api/ngo/donation-requests` | `POST /`, `GET /`, `GET /<id>`, `PATCH /<id>/cancel` |
| **Donor Requests** | `/api/donor/donation-requests` | `GET /`, `GET /<id>`, `PATCH /<id>/approve`, `PATCH /<id>/reject` |
| **Donor Pickups** | `/api/donor/pickups` | `GET /`, `GET /<id>`, `PATCH /<id>/schedule`, `PATCH /<id>/fail` |
| **NGO Pickups** | `/api/ngo/pickups` | `GET /`, `GET /<id>`, `PATCH /<id>/confirm` (NGO submits OTP to confirm physical collection) |
| **Notifications** | `/api/notifications` | `GET /`, `GET /unread-count`, `PATCH /<id>/read`, `PATCH /read-all` |
| **Admin Operations** | `/api/admin` | `GET /dashboard`, `GET /users`, `GET /users/<id>`, `PATCH /users/<id>/verify`, `PATCH /users/<id>/reject`, `PATCH /users/<id>/suspend`, `PATCH /users/<id>/reactivate`, `GET /food-listings`, `GET /food-listings/<id>`, `PATCH /food-listings/<id>/moderate`, `GET /reports/donations`, `GET /reports/food-categories`, `GET /reports/monthly-trends`, `GET /reports/organization-activity`, `GET /reports/pickup-performance` |

---

## 14. Core Workflows

### 1. Donor Food Listing Workflow:
1. Authenticated, verified donor logs in and opens `/donor/listings`.
2. Fills out batch parameters: title, category (cooked meals, raw ingredients, bakery, etc.), quantity, unit, preparation time, expiry date, pickup deadline, storage instructions, and optional photo URL.
3. Submits listing (`POST /api/food-listings`). The system validates that `prepared_at <= pickup_deadline <= expiry_time`. Listing status becomes `available`.

### 2. NGO Discovery & Claim Workflow:
1. Verified NGO navigates to `/ngo/browse-food`.
2. Applies filters by food category, title search, or city.
3. Opens listing detail and requests a specific portion count (`POST /api/ngo/donation-requests`).
4. System automatically validates that `requested_quantity <= available_quantity`. Request status becomes `pending`.

### 3. Claim Approval & Reservation Workflow:
1. Donor receives an instant in-app notification and reviews request on `/donor/requests`.
2. Approving the claim (`PATCH /api/donor/donation-requests/<id>/approve`) transitions request status to `approved`, atomically decrements available quantity on the listing, and automatically creates a `pickup_record` with a generated 6-digit OTP (valid for 30 minutes).
3. The plain OTP is returned once to the donor in the approval response. The donor is instructed to share the OTP with the NGO during physical collection.
4. If remaining available quantity hits `0`, listing status automatically transitions to `fully_claimed`.

### 4. Physical Handover & OTP Completion Workflow:
1. NGO representative arrives at donor premises during the agreed pickup window.
2. The donor verbally shares the 6-digit OTP with the NGO representative.
3. NGO opens `/ngo/pickups`, enters the OTP and optional collection notes, and submits confirmation (`PATCH /api/ngo/pickups/<id>/confirm`).
4. Backend verifies the submitted OTP against the stored password hash (`check_password_hash`) and checks that `otp_expires_at` has not passed.
5. On successful match, pickup record transitions to `completed`, request transitions to `completed`, and a completion notification is sent to the donor.

### 5. Administrative Oversight Workflow:
1. Administrator inspects `/admin/dashboard` to view pending accounts, active listings, and community metrics.
2. Navigates to `/admin/users` to review FSSAI licenses or Darpan IDs, approving (`verify`) or denying (`reject`) registrations.
3. Moderates non-compliant food donations on `/admin/food-listings` via soft cancellation.
4. Generates data-driven analytical reports on `/admin/reports`.

---

## 15. Security & Compliance Architecture

- **Token-Based Authentication**: Stateless JWT Bearer tokens with configurable expiration (default 24 hours), managed via Flask-JWT-Extended.
- **Frontend Session Management**: Token stored in browser `localStorage` (`foodbridge_token`). Handled by Axios request/response interceptors with automatic session termination on 401.
- **Password Protection**: Secure password hashing using Werkzeug's `generate_password_hash` / `check_password_hash` with PBKDF2/scrypt and per-user automatic salt.
- **Physical Handover OTP**: Cryptographically secure 6-digit OTP generated via `secrets.randbelow(10)`, stored as a Werkzeug password hash with a 30-minute validity cutoff. Plain OTP is never stored in the database.
- **Strict Role-Based Access Control**:
  - `@role_required("donor" | "ngo" | "admin")` enforced on all protected endpoints.
  - `@verified_required` ensures unverified or suspended accounts cannot post or claim food, verified against live database state on every call.
  - Client-side `<RoleRoute>` guards prevent unauthorized view rendering.
- **Strict Input Validation**: Marshmallow schemas reject unexpected parameters (`unknown = RAISE`) to prevent mass assignment vulnerabilities.
- **Audit Logging**: Sensitive administrative actions and moderation events are recorded in the `audit_logs` table with action, entity details, timestamp, and client IP address.

---

## 16. Deployment Guidance

### Production Recommendations:

1. **Flask Backend**:
   - Run using an enterprise WSGI HTTP server:
     ```bash
     # Linux / Container:
     gunicorn -w 4 -b 0.0.0.0:5000 "app:create_app()"

     # Windows Server:
     waitress-serve --port=5000 --call app:create_app
     ```
   - Place behind a reverse proxy (Nginx or Cloudflare) providing SSL/TLS termination.
   - Set `FLASK_ENV=production`, `DEBUG=False`, and generate random 32-byte strings for `SECRET_KEY` and `JWT_SECRET_KEY`.
   - Configure `CLIENT_ORIGIN` to match your production domain.

2. **React Frontend**:
   - Build optimized production static assets:
     ```bash
     npm --prefix frontend run build
     ```
   - Serve the resulting `frontend/dist/` directory using Nginx, Cloudflare Pages, AWS S3 + CloudFront, or Vercel.
   - Configure Single Page Application fallback routing (rewrite all non-file routes to `/index.html`).

3. **MySQL Database**:
   - Host on a dedicated managed database (e.g. AWS RDS, GCP Cloud SQL, or DigitalOcean Managed MySQL).
   - Use non-root application credentials with least-privilege permissions.
   - Enforce automated daily backups and SSL connections (`ssl_mode=REQUIRED`).

---

## 17. Known Limitations & Scope Boundaries

1. **Strict Non-Commercial Boundary**: FoodBridge is strictly engineered for philanthropic surplus food rescue. No commercial buying, selling, or payment gateway integration is supported.
2. **Physical Delivery Logistics**: The platform coordinates collection scheduling and two-factor pickup verification; it does not dispatch third-party courier fleets.
3. **Admin Provisioning**: Administrative accounts are intentionally provisioned out-of-band via database administration to prevent public self-promotion.
4. **Offline Alerts**: Real-time updates are handled in-app via notification centers and polling; integration with SMS/SMTP gateways remains a future external service enhancement.

---

## License & Copyright

© 2026 FoodBridge Platform. All rights reserved. Built for community food security and commercial food waste elimination.
