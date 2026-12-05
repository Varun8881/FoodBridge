# Phase 9O – Admin Reports and Analytics Frontend

## 1. Overview & Objectives

Phase 9O implements the complete **Admin Reports and Analytics** dashboard for **FoodBridge** at `E:\FoodBridge\frontend`.

Connecting directly with the completed backend Phase 8C Reports & Analytics API (`/api/admin/reports/*`), this phase equips verified administrators with:
1. **Donation Overview**: High-level platform totals for food listings, total quantity listed, available portions, claimed portions, and a breakdown of donation requests by status, with customizable date range filtering (`start_date`, `end_date`).
2. **Monthly Trends**: A 12-month chronological progression tracking listings created, quantity donated, donation requests, and completed pickups, with a calendar year selector.
3. **Organization Activity & Rankings**: Summary statistics for donor and NGO account statuses (total, verified, pending) alongside impact rankings of top active food donors and top active NGOs.
4. **Food Category Distribution**: Volume, listing counts, available portions, and completed pickups across all seven standard food categories, sorted by volume descending.
5. **Pickup Performance & Efficiency**: Physical turnaround metrics including total, completed, scheduled, failed, and expired pickups, completion rate percentage, and average completion turnaround duration in minutes and hours.

No backend routes, schemas, models, or MySQL database tables were modified.

---

## 2. API Endpoints & Service Integration

[`frontend/src/services/adminService.js`](file:///E:/FoodBridge/frontend/src/services/adminService.js) was extended with five dedicated reporting methods:

| Action | HTTP Method | Endpoint | Description |
| :--- | :--- | :--- | :--- |
| **Donation Overview** | `GET` | `/api/admin/reports/donations` | Returns aggregated metrics across listings, quantities, requests by status, and completed pickups with optional `start_date` and `end_date`. |
| **Monthly Trends** | `GET` | `/api/admin/reports/monthly-trends` | Returns a 12-month chronological summary for a given `year` (2000–2100). |
| **Organization Activity** | `GET` | `/api/admin/reports/organization-activity` | Returns network account statistics and top active donors/NGOs with configurable `limit` (1–50). |
| **Food Categories** | `GET` | `/api/admin/reports/food-categories` | Returns category-wise volume, listing counts, available quantities, and completed pickups. |
| **Pickup Performance** | `GET` | `/api/admin/reports/pickup-performance` | Returns turnaround metrics, completion rates, and pickup status distribution. |

### Query Parameter Sanitization
- Backend query schemas (`AdminDateRangeQuerySchema`, `AdminYearQuerySchema`, `AdminActivityRankingQuerySchema`) strictly enforce `unknown=RAISE`. The service layer passes only valid parameters, omitting empty strings or unexpected query keys.

---

## 3. UI Components & Visualizations

Implemented in [`src/pages/admin/AdminReportsPage.jsx`](file:///E:/FoodBridge/frontend/src/pages/admin/AdminReportsPage.jsx):

### A. Navigation & Structure
- **Section Anchor Tabs**: Sticky navigation bar enabling smooth scrolling between report sections:
  - 📊 Donation Overview
  - 📈 Monthly Trends
  - 🍲 Food Categories
  - 🏢 Organization Activity
  - 🚚 Pickup Performance
- **Unified Actions**: "Refresh All" button and quick link back to `/admin/dashboard`.

### B. Donation Overview Section
- **Accounting Distinction**: Clear advisory banner highlighting that claimed quantity represents NGO portions allocated, distinct from completed physical pickups.
- **KPI Summary Cards**: Total food listings, total quantity listed, claimed quantity, available quantity, total requests, and completed pickups.
- **Donut Status Chart**: Pure SVG donut visualization breaking down donation requests by status (`completed`, `approved`, `pending`, `cancelled`, `rejected`) with exact counts, percentages, and legend.
- **Allocation Rates**: Comparative visual progress bars showing claimed vs available ratios.
- **Date Range Filters**: Interactive `start_date` and `end_date` inputs with validation preventing inverted dates.

### C. Monthly Trends Section
- **Calendar Year Selector**: Selectable calendar year (e.g. 2026, 2025, 2024), re-fetching trend data dynamically.
- **Metric Selector Pills**: Toggle visualization focus between:
  - Quantity Donated (Units/kg)
  - Food Listings Posted
  - Donation Claims Submitted
  - Completed Handover Pickups
- **Interactive SVG Trend Chart**: Custom-built polyline chart with gradient fill area, dynamic Y-axis gridlines, data points, and interactive hover tooltips displaying exact monthly values.
- **Chronological Data Table**: 12-month breakdown showing all four metrics per month.

### D. Food Category Analysis Section
- **Comparative Volume Progress Bars**: Visualizes total vs available quantities per category against the maximum volume across the network.
- **Detailed Category Table**: Displays category icon, label, listing count, total quantity, available quantity, and completed pickup count.

### E. Organization Activity Section
- **Network Demographics**: Visual overview of food donor network (total, verified, pending) and NGO network (total, verified, pending).
- **Ranked Leaderboards**:
  - Top Active Food Donors (ranked by listings created and total quantity donated, with 🥇, 🥈, 🥉 badges).
  - Top Active NGOs & Shelters (ranked by completed donation requests and total quantity received).
- **Configurable Limit**: Dropdown to toggle between Top 5, Top 10, or Top 20 organizations.

### F. Pickup Performance Section
- **Radial Performance Gauge**: SVG circular gauge showing pickup completion percentage (e.g. 85.0%), with dynamic color coding (emerald for high, amber for medium, rose for low).
- **Status Breakdown Donut**: Donut chart displaying completed, scheduled, failed, and expired pickups.
- **Turnaround Duration Card**: Displays average completion time in minutes and hours between pickup scheduling and OTP verification.

---

## 4. Files Created or Modified

| File | Status | Description |
| :--- | :--- | :--- |
| `frontend/src/services/adminService.js` | **Modified** | Extended with `getDonationReport`, `getMonthlyTrends`, `getOrganizationActivity`, `getFoodCategoryReport`, and `getPickupPerformanceReport`. |
| `frontend/src/pages/admin/AdminReportsPage.jsx` | **Created / Implemented** | Full analytics and reporting dashboard with custom SVG visualizations, filters, and KPI cards. |
| `frontend/src/pages/admin/AdminDashboardPage.jsx` | **Modified** | Activated the Reports & Impact Analytics operational hub card with link to `/admin/reports`. |
| `docs/PHASE_9O_ADMIN_REPORTS_ANALYTICS_FRONTEND.md` | **Created** | Comprehensive technical architecture and documentation for Phase 9O. |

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
dist/assets/index-Biogrc7U.css   48.16 kB │ gzip:   8.44 kB
dist/assets/index-Br_iRtRs.js   715.09 kB │ gzip: 161.47 kB
✓ built in 11.09s
```

Compilation completed cleanly with exit code 0.

---

## 6. Known Limitations & Scope Boundaries

1. **Lightweight Native SVG Implementation**:
   - Rather than introducing heavyweight third-party charting libraries, clean responsive SVG vector graphics were implemented. This keeps the bundle lightweight, fast, and free of dependency conflicts.
2. **Read-Only Reporting**:
   - All reporting endpoints perform read-only analytical aggregations. No analytical data can mutate underlying listing or pickup records.
3. **Turnaround Duration Metric Availability**:
   - If no completed pickups exist, `average_completion_time_minutes` returns `null` from the backend and is handled by displaying `"N/A"`.
