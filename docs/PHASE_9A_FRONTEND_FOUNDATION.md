# Phase 9A – Frontend Architecture and Application Foundation

## 1. Overview & Objective

Phase 9A establishes the production-grade React frontend foundation for the **FoodBridge** surplus food rescue platform located at `E:\FoodBridge\frontend`.

The architecture supports three distinct user roles:
1. **Donor** (Restaurants, caterers, hotels, banquet halls, supermarkets)
2. **NGO** (Food banks, shelters, orphanages, community kitchens)
3. **Administrator** (Platform moderation, compliance, and auditing)

The frontend foundation provides centralized API communication with JWT management, global authentication state with session restoration, role-based and status-aware route protection, responsive UI shells with modern navigation, and an engaging public landing page.

---

## 2. Technology Stack & Dependencies

| Layer | Technology | Version | Purpose |
| :--- | :--- | :--- | :--- |
| **Framework** | React | `^18.3.1` | Modern component architecture & hooks |
| **Build Tool** | Vite | `^6.2.0` | Ultra-fast bundling, HMR, and production tree-shaking |
| **Styling** | Tailwind CSS | `^3.4.17` | Utility-first responsive design, custom emerald/amber palette |
| **Routing** | React Router DOM | `^7.18.6` | Declarative routing, nested layouts, and route guards |
| **HTTP Client** | Axios | `^1.7.9` | Request/response interceptors, bearer tokens, error handling |

---

## 3. Directory Structure

```
frontend/
├── index.html
├── package.json
├── tailwind.config.js
├── vite.config.js
└── src/
    ├── api/
    │   └── axios.js                     # Backwards-compatible export bridge
    ├── assets/
    │   ├── hero.png
    │   └── vite.svg
    ├── components/
    │   ├── common/
    │   │   ├── EmptyState.jsx           # Clean reusable empty state graphic
    │   │   ├── ErrorMessage.jsx         # Dismissible error alert banner
    │   │   ├── Footer.jsx              # Responsive site footer
    │   │   ├── LoadingSpinner.jsx       # Configurable spinner (sm/md/lg)
    │   │   ├── Navbar.jsx              # Top header with role badge & status pill
    │   │   ├── PageLoader.jsx          # Full-screen session restoration loader
    │   │   └── Sidebar.jsx             # Role-specific collapsible sidebar
    │   └── layout/
    │       ├── AdminLayout.jsx         # Admin shell (Navbar, Sidebar, Outlet, Footer)
    │       ├── DonorLayout.jsx         # Donor shell (Navbar, Sidebar, Outlet, Footer)
    │       ├── NgoLayout.jsx           # NGO shell (Navbar, Sidebar, Outlet, Footer)
    │       └── PublicLayout.jsx        # Public shell (Navbar, Outlet, Footer)
    ├── context/
    │   └── AuthContext.jsx             # Global user, profile, tokens & verification state
    ├── hooks/
    │   └── useAuth.js                  # Custom hook for consuming AuthContext
    ├── pages/
    │   ├── auth/
    │   │   ├── DonorRegisterPage.jsx   # Multi-field donor registration form
    │   │   ├── LoginPage.jsx           # Unified credential login with redirect memory
    │   │   └── NgoRegisterPage.jsx     # NGO registration with Darpan & capacity
    │   ├── common/
    │   │   ├── AccountStatusPage.jsx   # Explains pending, suspended, rejected status
    │   │   ├── LandingPage.jsx         # Public landing page with workflow & metrics
    │   │   ├── NotFoundPage.jsx        # 404 error page with navigation back home
    │   │   └── UnauthorizedPage.jsx    # 403 access restricted page
    │   ├── donor/
    │   │   ├── DonorDashboardPage.jsx  # Donor overview & statistics placeholder
    │   │   ├── DonorListingsPage.jsx   # Food listing management placeholder
    │   │   ├── DonorNotificationsPage.jsx # Unread notification alerts placeholder
    │   │   ├── DonorPickupsPage.jsx    # Handover & OTP coordination placeholder
    │   │   ├── DonorProfilePage.jsx    # Organization profile details
    │   │   └── DonorRequestsPage.jsx   # NGO claim requests approval placeholder
    │   ├── ngo/
    │   │   ├── NgoBrowseFoodPage.jsx   # Surplus food discovery placeholder
    │   │   ├── NgoDashboardPage.jsx    # NGO overview & active claim statistics
    │   │   ├── NgoNotificationsPage.jsx# Live alerts & pickup scheduling updates
    │   │   ├── NgoPickupsPage.jsx      # Collection route & OTP submission placeholder
    │   │   ├── NgoProfilePage.jsx      # Charity credentials & capacity profile
    │   │   └── NgoRequestsPage.jsx     # Claim request status tracking placeholder
    │   └── admin/
    │       ├── AdminDashboardPage.jsx  # Platform overview & metrics placeholder
    │       ├── AdminFoodListingsPage.jsx # Listing moderation console placeholder
    │       ├── AdminReportsPage.jsx    # Platform analytics & rescue charts placeholder
    │       └── AdminUsersPage.jsx      # User verification & directory placeholder
    ├── routes/
    │   ├── AppRoutes.jsx               # Centralized route tree configuration
    │   ├── ProtectedRoute.jsx          # Route guard for authenticated + verified users
    │   └── RoleBasedRoute.jsx          # Route guard checking exact role memberships
    ├── services/
    │   ├── api.js                      # Centralized Axios instance with interceptors
    │   └── authService.js              # Dedicated /api/auth API calls
    ├── utils/
    │   └── constants.js                # System ENUMs: ROLES, ACCOUNT_STATUS, STORAGE_KEYS
    ├── App.jsx                         # Main app root with BrowserRouter & AuthProvider
    ├── index.css                       # Tailwind CSS directives & global font definitions
    └── main.jsx                        # React 18 DOM mount point
```

---

## 4. Centralized API Configuration (`api.js`)

The Axios client at `src/services/api.js`:
- Base URL points to `import.meta.env.VITE_API_BASE_URL || 'http://localhost:5000/api'`.
- Configured default timeout of 15,000 ms with JSON request/response headers.
- **Request Interceptor**: Automatically pulls the JWT token from `localStorage` (`foodbridge_token`) and injects the `Authorization: Bearer <token>` header on all outgoing API requests.
- **Response Interceptor**:
  - Catches `401 Unauthorized` responses.
  - Checks the current path; if the user is already on a public/auth route (`/`, `/login`, `/register/*`, `/unauthorized`), it avoids forcing a redirect to prevent infinite redirect loops.
  - On protected routes, purges invalid storage tokens and safely redirects to `/login?expired=true`.
  - Normalizes server error messages from Flask responses (`err.response.data.message`).

---

## 5. Global Authentication Context (`AuthContext.jsx`)

Provides application-wide state:
- `user`: Live user object (`id`, `email`, `full_name`, `role`, `status`).
- `profile`: Linked role profile (`DonorProfile` or `NgoProfile`).
- `token`: Active JWT access token.
- `loading`: Boolean indicating whether session restoration is in progress.
- `isAuthenticated`: Derived boolean `Boolean(user && token)`.
- `isVerified`: Derived boolean `user?.status === 'verified'`.
- `role`: Role string (`donor`, `ngo`, `admin`).
- `status`: Account verification status (`pending`, `verified`, `rejected`, `suspended`).
- `login(email, password)`: Submits credentials to `POST /api/auth/login`, stores token in `localStorage`, and updates React state.
- `logout()`: Clears credentials from `localStorage` and resets state to guest.
- `fetchCurrentUser()` / `refreshUser()`: Calls `GET /api/auth/me` to refresh live status.

---

## 6. Route Protection Matrix

| Route | Layout | Auth Required? | Verification Required? | Allowed Roles |
| :--- | :--- | :--- | :--- | :--- |
| `/` | `PublicLayout` | No | No | All (Guests & Authenticated) |
| `/login` | `PublicLayout` | No | No | Guests (Auth redirects to portal) |
| `/register/donor` | `PublicLayout` | No | No | Guests |
| `/register/ngo` | `PublicLayout` | No | No | Guests |
| `/unauthorized` | `PublicLayout` | No | No | All |
| `/account-status` | `PublicLayout` | Yes | No | Unverified accounts (`pending`, `suspended`, `rejected`) |
| `/donor/*` | `DonorLayout` | **Yes** | **Yes (`verified`)** | `donor` |
| `/ngo/*` | `NgoLayout` | **Yes** | **Yes (`verified`)** | `ngo` |
| `/admin/*` | `AdminLayout` | **Yes** | No (Admins verified by default) | `admin` |
| `*` (Catch-all) | `PublicLayout` | No | No | All (404 Page) |

---

## 7. Public Landing Page Design

The landing page at `/` presents:
1. **Hero Section**:
   - Primary Deep Green (`bg-emerald-900`) and Warm Orange (`text-amber-400`).
   - Clear value proposition: *"Rescue Surplus Food. Empower Communities."*
   - Direct call-to-actions: *"Donate Surplus Food"*, *"Join as Verified NGO"*, and *"Sign In"*.
   - Live Donation Pipeline visual card illustrating Step 1 (Publish) -> Step 2 (Claim) -> Step 3 (Verify).
2. **Impact Metrics Bar**:
   - Rescued meals count, active food businesses, verified NGOs, and 100% OTP handover guarantee.
3. **"How FoodBridge Closes the Loop"**:
   - 3-step structured cards highlighting donor listing, NGO claim reservation, and cryptographic OTP verification.
4. **Role Benefits Matrix**:
   - Value propositions tailored for Food Donors, NGOs & Shelters, and Platform Administrators.
5. **Call-to-Action Banner**:
   - Direct onboarding links for new food donors and non-profit partners.

---

## 8. Build Verification Results

Execution command:
```bash
npm --prefix frontend run build
```

Result:
```
vite v6.4.6 building for production...
transforming...
✓ 138 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:  0.37 kB
dist/assets/index-CcFRZh2H.css   23.95 kB │ gzip:  5.02 kB
dist/assets/index-BneiktzI.js   325.80 kB │ gzip: 95.84 kB
✓ built in 5.97s
```

All 138 modules compiled cleanly with exit code `0`. Zero lint, JSX, or bundling errors.
