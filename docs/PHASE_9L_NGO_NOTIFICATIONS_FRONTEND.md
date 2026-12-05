# Phase 9L – NGO Notifications Frontend

## 1. Overview & Objectives

Phase 9L implements the complete **NGO Notifications Center** frontend for **FoodBridge** at `E:\FoodBridge\frontend`.

Connecting directly with the existing backend Phase 7B Notifications Management API (`/api/notifications/*`), this phase enables authenticated NGOs to:
1. View all incoming lifecycle notifications regarding donation request approvals, claim rejections/cancellations, pickup scheduling, OTP generation, and administrative announcements.
2. Filter notifications by read status (`All Notifications`, `Unread Only`, `Read Only`) with server-side pagination.
3. Visually distinguish between unread notifications (emerald-accented border, focus ring, bold title, amber unread badge, and quick action button) and read notifications.
4. Mark individual notifications as read (`PATCH /api/notifications/<id>/read`) with optimistic local UI updates and reactive unread counter synchronization.
5. Mark all notifications as read (`PATCH /api/notifications/read-all`) via a confirmation modal dialog, resetting the unread count.
6. Provide role-aware contextual navigation links:
   - Donation request notifications → `/ngo/requests` ("View in My Requests →")
   - Pickup and handover notifications → `/ngo/pickups` ("View in Pickups & Collection →")
   - General notices → displayed cleanly without fabricated route links.
7. Ensure role-aware navigation in `Navbar.jsx` (Donor → `/donor/notifications`, NGO → `/ngo/notifications`, Admin → notifications bell hidden/protected) and unread badge synchronization in `Sidebar.jsx`.

No backend routes, schemas, models, or MySQL database tables were modified.

---

## 2. API Endpoints & Service Integration

Phase 9L reuses the centralized service client at [`frontend/src/services/notificationService.js`](file:///E:/FoodBridge/frontend/src/services/notificationService.js) using the configured Axios client with automatic Bearer token injection.

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **List Notifications** | `GET` | `/api/notifications` | Retrieves paginated notifications for the authenticated NGO. Accepts `page`, `per_page`, and optional `is_read` boolean (`true`, `false`). |
| **Get Unread Count** | `GET` | `/api/notifications/unread-count` | Queries unread notification count for the authenticated NGO. |
| **Mark as Read** | `PATCH` | `/api/notifications/<id>/read` | Marks a single notification as read. Validates ownership and operates idempotently. |
| **Mark All as Read** | `PATCH` | `/api/notifications/read-all` | Atomically marks all unread notifications belonging to the authenticated NGO as read. |

### Query Parameter Sanitization
- `NotificationQuerySchema` strictly enforces `unknown=RAISE`. The service layer passes only valid parameters (`page`, `per_page`, and boolean `is_read`), completely omitting empty strings, nulls, or unexpected query keys.

---

## 3. UI Components & Capabilities

### A. NGO Notifications Page (`src/pages/ngo/NgoNotificationsPage.jsx`)
- **Header Banner:**
  - Displays title ("NGO Notifications"), live unread status pill (with glowing pulse indicator when unread items exist), and NGO-specific subtitle.
  - "Mark All as Read" button (visible when unread notifications exist).
  - Manual "Refresh" button that synchronizes both the notifications feed and the unread count badge.
- **Filter Tabs:**
  - `All Notifications` (returns all records).
  - `Unread Only` (`is_read=false`).
  - `Read Only` (`is_read=true`).
  - Displays current items count vs. total items in category.
- **Notification Cards:**
  - Type-specific styling and icons tailored for NGO context:
    - `donation_request`: 📥 Amber badge ("Donation Request").
    - `pickup`: 🚚 Emerald badge ("Pickup & Collection").
    - `general`: 🔔 Blue badge ("Organization Notice").
    - Other/fallback: 📣 Slate badge ("Platform Alert").
  - Formatted localized date & time (`formatDisplayDate`).
  - Unread vs. Read visual distinction:
    - **Unread:** White background with emerald border, subtle focus ring, bold title, amber unread pill, and `Mark Read` action button.
    - **Read:** Muted background, slate read pill, regular font weight, no action button.
  - Contextual Navigation Links:
    - If `type === 'donation_request'`: Link to `/ngo/requests` ("View in My Requests →").
    - If `type === 'pickup'`: Link to `/ngo/pickups` ("View in Pickups & Collection →").
  - Inline "Mark Read" button with loading spinner during processing.
- **Server-Side Pagination:** Previous/Next controls, active page number, total pages, and total count.
- **Confirmation Modal for "Mark All as Read":** Modal dialog confirming bulk status update, preventing accidental triggers.
- **Empty & Error States:** Integrates [`EmptyState`](file:///E:/FoodBridge/frontend/src/components/common/EmptyState.jsx) when no notifications match the filter, and [`ErrorMessage`](file:///E:/FoodBridge/frontend/src/components/common/ErrorMessage.jsx) with retry capabilities.

### B. Role-Aware Navigation Integration
- **Role-Aware Bell in Desktop & Mobile Navbar ([`Navbar.jsx`](file:///E:/FoodBridge/frontend/src/components/common/Navbar.jsx)):**
  - Donor users route to `/donor/notifications`.
  - NGO users route to `/ngo/notifications`.
  - Admin users do not see the notification bell and are not redirected to donor/NGO notification paths.
- **Sidebar Integration ([`Sidebar.jsx`](file:///E:/FoodBridge/frontend/src/components/common/Sidebar.jsx)):**
  - Renders `/ngo/notifications` with a live unread counter badge when `unreadCount > 0`.
- **Global Context ([`NotificationContext.jsx`](file:///E:/FoodBridge/frontend/src/context/NotificationContext.jsx) & [`useNotifications.js`](file:///E:/FoodBridge/frontend/src/hooks/useNotifications.js)):**
  - Synchronizes live unread count reactively across the application without polling.

---

## 4. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/pages/ngo/NgoNotificationsPage.jsx` | **Created / Implemented** | Full NGO Notifications Center with filtering, card feed, contextual links, pagination, inline mark read, and mark all modal. |
| `frontend/src/components/common/Navbar.jsx` | **Verified / Maintained** | Role-aware notification bell routing (`/donor/notifications` vs `/ngo/notifications`) and visibility rules. |
| `frontend/src/components/common/Sidebar.jsx` | **Verified** | NGO sidebar navigation link pointing to `/ngo/notifications` with unread badge. |
| `frontend/src/routes/AppRoutes.jsx` | **Verified** | Verified route registration at `/ngo/notifications` inside verified NGO protected layout. |
| `docs/PHASE_9L_NGO_NOTIFICATIONS_FRONTEND.md` | **Created** | Comprehensive technical and architectural documentation for Phase 9L. |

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
✓ 147 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:   0.37 kB
dist/assets/index-C9MBdac0.css   41.18 kB │ gzip:   7.51 kB
dist/assets/index-fmMEKCiS.js   601.09 kB │ gzip: 141.00 kB
✓ built in 8.70s
```

Compilation completed cleanly with exit code 0.
