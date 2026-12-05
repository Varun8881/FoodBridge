import api from './api';

/**
 * Service handling all Donor operations, dashboard metrics, and profile management.
 */
export const donorService = {
  /**
   * GET /api/donor/profile
   * Fetch authenticated donor profile and user details
   */
  async getProfile() {
    const response = await api.get('/donor/profile');
    return response.data;
  },

  /**
   * PUT /api/donor/profile
   * Update donor profile details. Strict field sanitization to prevent unknown fields.
   */
  async updateProfile(updates) {
    const ALLOWED_FIELDS = [
      'full_name',
      'phone',
      'organization_name',
      'org_type',
      'contact_person',
      'organization_phone',
      'address',
      'city',
      'pincode',
      'fssai_license_no',
    ];

    const sanitized = {};
    for (const key of ALLOWED_FIELDS) {
      if (key in updates) {
        const val = updates[key];
        if (typeof val === 'string') {
          sanitized[key] = val.trim();
        } else {
          sanitized[key] = val;
        }
      }
    }

    const response = await api.put('/donor/profile', sanitized);
    return response.data;
  },

  /**
   * GET /api/food-listings/my-listings
   * Fetch food listings published by the authenticated donor
   */
  async getMyListings(params = {}) {
    const response = await api.get('/food-listings/my-listings', { params });
    return response.data;
  },

  /**
   * GET /api/donor/donation-requests
   * Fetch requests submitted on the donor's food listings
   */
  async getDonationRequests(params = {}) {
    const response = await api.get('/donor/donation-requests', { params });
    return response.data;
  },

  /**
   * GET /api/donor/pickups
   * Fetch pickup records associated with the donor's approved requests
   */
  async getPickups(params = {}) {
    const response = await api.get('/donor/pickups', { params });
    return response.data;
  },

  /**
   * GET /api/notifications
   * Fetch notifications for the authenticated user
   */
  async getNotifications(params = {}) {
    const response = await api.get('/notifications', { params });
    return response.data;
  },

  /**
   * Aggregate metrics and recent activity feeds for the Donor Dashboard.
   * Performs concurrent requests with graceful fallbacks.
   */
  async getDashboardSummary() {
    const [
      totalListingsRes,
      activeListingsRes,
      pendingReqsRes,
      approvedReqsRes,
      completedPickupsRes,
      recentRequestsRes,
      upcomingPickupsRes,
      recentNotifsRes,
    ] = await Promise.allSettled([
      // 1. Total listings count
      api.get('/food-listings/my-listings', { params: { per_page: 1 } }),
      // 2. Active available listings count
      api.get('/food-listings/my-listings', { params: { status: 'available', per_page: 1 } }),
      // 3. Pending donation requests count
      api.get('/donor/donation-requests', { params: { status: 'pending', per_page: 1 } }),
      // 4. Approved donation requests count
      api.get('/donor/donation-requests', { params: { status: 'approved', per_page: 1 } }),
      // 5. Completed pickups count
      api.get('/donor/pickups', { params: { status: 'completed', per_page: 1 } }),
      // 6. Recent donation requests (up to 5 items)
      api.get('/donor/donation-requests', { params: { per_page: 5, page: 1 } }),
      // 7. Upcoming/scheduled pickups (up to 5 items)
      api.get('/donor/pickups', { params: { per_page: 5, page: 1 } }),
      // 8. Recent notifications (up to 5 items)
      api.get('/notifications', { params: { per_page: 5, page: 1 } }),
    ]);

    return {
      totalListings:
        totalListingsRes.status === 'fulfilled' ? totalListingsRes.value.data?.total || 0 : 0,
      activeListings:
        activeListingsRes.status === 'fulfilled' ? activeListingsRes.value.data?.total || 0 : 0,
      pendingRequests:
        pendingReqsRes.status === 'fulfilled'
          ? pendingReqsRes.value.data?.pagination?.total_items || 0
          : 0,
      approvedRequests:
        approvedReqsRes.status === 'fulfilled'
          ? approvedReqsRes.value.data?.pagination?.total_items || 0
          : 0,
      completedPickups:
        completedPickupsRes.status === 'fulfilled'
          ? completedPickupsRes.value.data?.pagination?.total_items || 0
          : 0,
      recentRequests:
        recentRequestsRes.status === 'fulfilled'
          ? recentRequestsRes.value.data?.donation_requests || []
          : [],
      upcomingPickups:
        upcomingPickupsRes.status === 'fulfilled'
          ? upcomingPickupsRes.value.data?.pickups || []
          : [],
      recentNotifications:
        recentNotifsRes.status === 'fulfilled'
          ? recentNotifsRes.value.data?.notifications || []
          : [],
    };
  },
};

export default donorService;
