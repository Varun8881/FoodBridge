# Phase 9G – Donor Notifications Center Frontend

## 1. Overview & Objectives

Phase 9G implements the complete **Donor Notifications Center** frontend for **FoodBridge** at `E:\FoodBridge\frontend`.

Connecting directly with the completed backend Phase 7B Notifications Management API (`/api/notifications/*`), this phase enables authenticated donors to:
1. View all system and lifecycle notifications (donation claims, collection scheduling, handover confirmations, and administrator notices).
2. Filter notifications by read status (`All Notifications`, `Unread Only`, `Read Only`) with server-side pagination.
3. View clear visual distinctions between unread notifications (accented border, highlighted card, unread badge, and quick action button) and read notifications.
4. Mark individual notifications as read (`PATCH /api/notifications/<id>/read`) with instant optimistic UI update and live unread counter synchronization.
5. Mark all notifications as read (`PATCH /api/notifications/read-all`) via a confirmation dialog, resetting the global unread count.
6. Display real-time unread counts in the desktop/mobile Navbar and Sidebar without introducing background polling timers.

All features interact directly with the existing backend endpoints without altering backend code or the MySQL database schema.

---

## 2. API Endpoints & Service Integration

A dedicated service client was established at [`frontend/src/services/notificationService.js`](file:///E:/FoodBridge/frontend/src/services/notificationService.js) utilizing the centralized Axios client with automatic Bearer token injection.

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **List Notifications** | `GET` | `/api/notifications` | Retrieves paginated notifications. Accepts `page`, `per_page`, and optional `is_read` boolean (`true`, `false`). |
| **Get Unread Count** | `GET` | `/api/notifications/unread-count` | Efficiently queries the database index for total unread notifications belonging to the user. |
| **Mark as Read** | `PATCH` | `/api/notifications/<id>/read` | Marks a single notification as read. Validates ownership and operates idempotently. |
| **Mark All as Read** | `PATCH` | `/api/notifications/read-all` | Atomically marks all unread notifications belonging to the authenticated user as read. |

### Query Parameter Sanitization
- `NotificationQuerySchema` strictly enforces `unknown=RAISE`. The service layer passes only valid parameters (`page`, `per_page`, and boolean `is_read`), completely omitting empty strings or unexpected query keys.

---

## 3. UI Components & Feature Capabilities

### A. Donor Notifications Directory (`src/pages/donor/DonorNotificationsPage.jsx`)
- **Header Banner:**
  - Displays page title, live unread status pill (with glowing pulse indicator when unread items exist), and description.
  - "Mark All as Read" button (visible when unread notifications exist).
  - Manual "Refresh" button that synchronizes both the notifications feed and the unread count badge.
- **Filter Tabs:**
  - `All Notifications` (returns all records).
  - `Unread Only` (`is_read=false`).
  - `Read Only` (`is_read=true`).
  - Displays current items count vs. total items in category.
- **Notification Cards:**
  - Type-specific styling and icons:
    - `donation_request`: 📥 Amber badge ("Donation Request").
    - `pickup`: 🚚 Emerald badge ("Pickup & Handover").
    - `general`: 🔔 Blue badge ("Account Notice").
    - Other/fallback: 📣 Slate badge.
  - Formatted localized date & time.
  - Unread vs. Read visual distinction:
    - **Unread:** White background with emerald border, subtle focus ring, bold title, amber unread pill, and `Mark Read` action button.
    - **Read:** Muted background, slate read pill, regular font weight, no action button.
  - Inline "Mark Read" button with loading spinner during processing.
- **Server-Side Pagination:** Previous/Next controls, active page number, total pages, and total count.
- **Confirmation Modal for "Mark All as Read":** Modal dialog confirming bulk status update, preventing accidental triggers.
- **Empty & Error States:** Integrates [`EmptyState`](file:///E:/FoodBridge/frontend/src/components/common/EmptyState.jsx) when no notifications match the filter, and [`ErrorMessage`](file:///E:/FoodBridge/frontend/src/components/common/ErrorMessage.jsx) with retry capabilities.

### B. Navbar & Sidebar Integration
- **Notification Context ([`NotificationContext.jsx`](file:///E:/FoodBridge/frontend/src/context/NotificationContext.jsx) & [`useNotifications.js`](file:///E:/FoodBridge/frontend/src/hooks/useNotifications.js)):**
  - Manages `unreadCount` globally.
  - Automatically fetches the unread count once upon user authentication.
  - Clears count upon logout.
  - No background intervals or polling timers are used; updates occur reactively when actions are executed or the page is refreshed.
- **Desktop & Mobile Navbar ([`Navbar.jsx`](file:///E:/FoodBridge/frontend/src/components/common/Navbar.jsx)):**
  - Renders a notification bell link connecting to `/donor/notifications`.
  - Displays an amber unread badge with exact count (or `99+` if over 99).
- **Sidebar Navigation ([`Sidebar.jsx`](file:///E:/FoodBridge/frontend/src/components/common/Sidebar.jsx)):**
  - Displays an unread count badge next to the "Notifications" navigation item when `unreadCount > 0`.

---

## 4. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/notificationService.js` | **Created** | Dedicated API client for notification listing, unread count query, and read updates. |
| `frontend/src/context/NotificationContext.jsx` | **Created** | Global context provider managing authenticated unread notification count. |
| `frontend/src/hooks/useNotifications.js` | **Created** | Custom hook exposing unread count and refresh actions across UI components. |
| `frontend/src/App.jsx` | **Modified** | Wrapped application route hierarchy with `<NotificationProvider>`. |
| `frontend/src/components/common/Navbar.jsx` | **Modified** | Integrated notification bell icon and dynamic unread badge in desktop and mobile menus. |
| `frontend/src/components/common/Sidebar.jsx` | **Modified** | Added dynamic unread count pill badge to the Notifications nav link. |
| `frontend/src/pages/donor/DonorNotificationsPage.jsx` | **Updated** | Complete notifications feed, filter tabs, mark as read actions, confirmation modal, and pagination. |
| `docs/PHASE_9G_DONOR_NOTIFICATIONS_FRONTEND.md` | **Created** | Technical architecture documentation for Phase 9G. |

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
✓ 146 modules transformed.
rendering chunks...
computing gzip size...
dist/index.html                   0.57 kB │ gzip:   0.37 kB
dist/assets/index-DGGL-meS.css   37.87 kB │ gzip:   7.07 kB
dist/assets/index-CejSeHxm.js   483.22 kB │ gzip: 122.10 kB
✓ built in 8.33s
```
- **Exit Code:** `0` (Success)
- **Errors/Warnings:** `0`

---

## 6. Commitments & Constraints Preserved
- **Backend Unchanged:** Zero modifications to backend routes, models, schemas, or database migrations.
- **Database Schema:** No changes to MySQL schema, tables, or existing records.
- **No Extra Endpoints or Mutations:** No delete-notification or mark-unread features were added; strictly adhered to read and read-all endpoints.
- **Performance:** No background timers or polling loops were introduced.
- **Role Scoping:** Only donor notification flows implemented in this phase.
- **Test Integrity:** No test suites or database cleanups executed.
