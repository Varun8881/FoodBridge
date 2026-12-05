import api from './api';

export const ADMIN_USER_ROLES = [
  { value: '', label: 'All Roles' },
  { value: 'donor', label: 'Food Donors' },
  { value: 'ngo', label: 'NGOs' },
  { value: 'admin', label: 'Administrators' },
];

export const ADMIN_USER_STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'pending', label: 'Pending Review' },
  { value: 'verified', label: 'Verified' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'suspended', label: 'Suspended' },
];

export const ADMIN_FOOD_CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'cooked_meals', label: 'Cooked Meals', icon: '🍲' },
  { value: 'raw_ingredients', label: 'Raw Ingredients', icon: '🥕' },
  { value: 'packaged_food', label: 'Packaged Food', icon: '📦' },
  { value: 'baked_goods', label: 'Baked Goods', icon: '🍞' },
  { value: 'fruits_vegetables', label: 'Fruits & Vegetables', icon: '🍎' },
  { value: 'beverages', label: 'Beverages', icon: '🧃' },
  { value: 'other', label: 'Other', icon: '🍱' },
];

export const ADMIN_FOOD_STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'available', label: 'Available' },
  { value: 'partially_claimed', label: 'Partially Claimed' },
  { value: 'fully_claimed', label: 'Fully Claimed' },
  { value: 'expired', label: 'Expired' },
  { value: 'cancelled', label: 'Cancelled' },
];

/**
 * Service for administrative operations.
 * Communicates with backend Phase 8A and 8B /api/admin/* endpoints.
 */
export const adminService = {
  /**
   * GET /api/admin/dashboard
   * Returns high-level platform summary statistics computed via SQL aggregates.
   */
  async getDashboardStatistics() {
    const response = await api.get('/admin/dashboard');
    return response.data;
  },

  /**
   * GET /api/admin/users
   * Lists users with pagination, optional role/status filters, and search by name/email.
   * Parameter sanitization respects Marshmallow unknown=RAISE.
   */
  async getUsers(params = {}) {
    const cleanParams = {};
    if (params.page) cleanParams.page = Number(params.page);
    if (params.per_page) cleanParams.per_page = Number(params.per_page);
    if (params.role && params.role.trim()) cleanParams.role = params.role.trim();
    if (params.status && params.status.trim()) cleanParams.status = params.status.trim();
    if (params.search && params.search.trim()) cleanParams.search = params.search.trim();

    const response = await api.get('/admin/users', { params: cleanParams });
    return response.data;
  },

  /**
   * GET /api/admin/users/<user_id>
   * Returns detailed user record along with full donor or NGO profile data.
   */
  async getUserDetails(userId) {
    const response = await api.get(`/admin/users/${userId}`);
    return response.data;
  },

  /**
   * PATCH /api/admin/users/<user_id>/verify
   * Verifies a pending donor or NGO account.
   */
  async verifyUser(userId) {
    const response = await api.patch(`/admin/users/${userId}/verify`, {});
    return response.data;
  },

  /**
   * PATCH /api/admin/users/<user_id>/reject
   * Rejects a pending donor or NGO account with optional reason.
   */
  async rejectUser(userId, reason = '') {
    const payload = {};
    if (reason && reason.trim()) payload.reason = reason.trim();
    const response = await api.patch(`/admin/users/${userId}/reject`, payload);
    return response.data;
  },

  /**
   * PATCH /api/admin/users/<user_id>/suspend
   * Suspends an active verified or pending donor/NGO account with optional reason.
   */
  async suspendUser(userId, reason = '') {
    const payload = {};
    if (reason && reason.trim()) payload.reason = reason.trim();
    const response = await api.patch(`/admin/users/${userId}/suspend`, payload);
    return response.data;
  },

  /**
   * PATCH /api/admin/users/<user_id>/reactivate
   * Reactivates a suspended donor/NGO account with optional notes.
   */
  async reactivateUser(userId, notes = '') {
    const payload = {};
    if (notes && notes.trim()) payload.notes = notes.trim();
    const response = await api.patch(`/admin/users/${userId}/reactivate`, payload);
    return response.data;
  },

  /**
   * GET /api/admin/food-listings
   * Lists food listings with pagination, category/status filters, title search,
   * organization name search, and city filtering.
   */
  async getFoodListings(params = {}) {
    const cleanParams = {};
    if (params.page) cleanParams.page = Number(params.page);
    if (params.per_page) cleanParams.per_page = Number(params.per_page);
    if (params.status && params.status.trim()) cleanParams.status = params.status.trim();
    if (params.category && params.category.trim()) cleanParams.category = params.category.trim();
    if (params.search && params.search.trim()) cleanParams.search = params.search.trim();
    if (params.organization_name && params.organization_name.trim()) {
      cleanParams.organization_name = params.organization_name.trim();
    }
    if (params.city && params.city.trim()) cleanParams.city = params.city.trim();

    const response = await api.get('/admin/food-listings', { params: cleanParams });
    return response.data;
  },

  /**
   * GET /api/admin/food-listings/<listing_id>
   * Returns complete administrative details for a specific food listing,
   * including donor organization and contact information.
   */
  async getFoodListingDetails(listingId) {
    const response = await api.get(`/admin/food-listings/${listingId}`);
    return response.data;
  },

  /**
   * PATCH /api/admin/food-listings/<listing_id>/moderate
   * Moderates (cancels) an active food listing (available or partially_claimed).
   */
  async moderateFoodListing(listingId, action = 'cancel', reason = '') {
    const payload = { action: 'cancel' };
    if (reason && reason.trim()) payload.reason = reason.trim();
    const response = await api.patch(`/admin/food-listings/${listingId}/moderate`, payload);
    return response.data;
  },

  /**
   * GET /api/admin/reports/donations
   * Returns aggregated platform donation metrics with optional date range.
   */
  async getDonationReport(params = {}) {
    const cleanParams = {};
    if (params.start_date && params.start_date.trim()) {
      cleanParams.start_date = params.start_date.trim();
    }
    if (params.end_date && params.end_date.trim()) {
      cleanParams.end_date = params.end_date.trim();
    }
    const response = await api.get('/admin/reports/donations', { params: cleanParams });
    return response.data;
  },

  /**
   * GET /api/admin/reports/monthly-trends
   * Returns 12-month chronological summary for a given year.
   */
  async getMonthlyTrends(year) {
    const params = {};
    if (year) params.year = Number(year);
    const response = await api.get('/admin/reports/monthly-trends', { params });
    return response.data;
  },

  /**
   * GET /api/admin/reports/organization-activity
   * Returns organization registration counts and top active donors/NGOs.
   */
  async getOrganizationActivity(limit = 10) {
    const params = {};
    if (limit) params.limit = Number(limit);
    const response = await api.get('/admin/reports/organization-activity', { params });
    return response.data;
  },

  /**
   * GET /api/admin/reports/food-categories
   * Returns category-wise volume, listing counts, and completed pickups.
   */
  async getFoodCategoryReport() {
    const response = await api.get('/admin/reports/food-categories');
    return response.data;
  },

  /**
   * GET /api/admin/reports/pickup-performance
   * Returns pickup status breakdown, completion rate, and turnaround duration.
   */
  async getPickupPerformanceReport() {
    const response = await api.get('/admin/reports/pickup-performance');
    return response.data;
  },
};

export default adminService;
