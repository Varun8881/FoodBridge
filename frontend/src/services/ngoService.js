import api from './api';

export const FOOD_CATEGORIES = [
  { value: '', label: 'All Categories' },
  { value: 'cooked_meals', label: 'Cooked Meals' },
  { value: 'raw_ingredients', label: 'Raw Ingredients' },
  { value: 'packaged_food', label: 'Packaged Food' },
  { value: 'baked_goods', label: 'Baked Goods' },
  { value: 'fruits_vegetables', label: 'Fruits & Vegetables' },
  { value: 'beverages', label: 'Beverages' },
  { value: 'other', label: 'Other' },
];

export const REQUEST_STATUSES = [
  { value: '', label: 'All Requests' },
  { value: 'pending', label: 'Pending Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'cancelled', label: 'Cancelled' },
  { value: 'completed', label: 'Completed' },
];

export const PICKUP_STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'expired', label: 'Expired' },
];

/**
 * Service handling NGO operations, profile management, food browsing, donation requests, and pickups.
 */
export const ngoService = {
  /**
   * GET /api/ngo/profile
   * Retrieve authenticated NGO profile, organization details, and account state.
   */
  async getProfile() {
    const response = await api.get('/ngo/profile');
    return response.data;
  },

  /**
   * PUT /api/ngo/profile
   * Update NGO profile with strict field filtering to respect backend unknown=RAISE schema.
   */
  async updateProfile(updates) {
    const ALLOWED_FIELDS = [
      'full_name',
      'phone',
      'ngo_name',
      'registration_number',
      'contact_person',
      'organization_phone',
      'operational_address',
      'city',
      'pincode',
      'beneficiary_capacity',
    ];

    const sanitized = {};
    for (const key of ALLOWED_FIELDS) {
      if (key in updates && updates[key] !== undefined && updates[key] !== null) {
        if (key === 'beneficiary_capacity') {
          const parsed = parseInt(updates[key], 10);
          if (!isNaN(parsed) && parsed > 0) {
            sanitized[key] = parsed;
          }
        } else if (typeof updates[key] === 'string') {
          const trimmed = updates[key].trim();
          if (trimmed !== '') {
            sanitized[key] = trimmed;
          }
        } else {
          sanitized[key] = updates[key];
        }
      }
    }

    const response = await api.put('/ngo/profile', sanitized);
    return response.data;
  },

  /**
   * POST /api/ngo/donation-requests
   * Submit a new donation claim request on an active available listing.
   * Body: { food_listing_id, requested_quantity, request_notes? }
   */
  async createDonationRequest({ food_listing_id, requested_quantity, request_notes }) {
    const payload = {
      food_listing_id: Number(food_listing_id),
      requested_quantity: Number(requested_quantity),
    };

    if (request_notes && typeof request_notes === 'string' && request_notes.trim() !== '') {
      payload.request_notes = request_notes.trim();
    }

    const response = await api.post('/ngo/donation-requests', payload);
    return response.data;
  },

  /**
   * GET /api/ngo/donation-requests
   * Fetch donation requests submitted by the authenticated NGO.
   */
  async getDonationRequests(params = {}) {
    const cleanParams = {};
    if (params.page) cleanParams.page = params.page;
    if (params.per_page) cleanParams.per_page = params.per_page;
    if (params.status && params.status.trim() !== '') {
      cleanParams.status = params.status.trim();
    }

    const response = await api.get('/ngo/donation-requests', { params: cleanParams });
    return response.data;
  },

  /**
   * GET /api/ngo/donation-requests/<request_id>
   * Fetch details of a specific donation request belonging to the authenticated NGO.
   */
  async getDonationRequestDetails(requestId) {
    const response = await api.get(`/ngo/donation-requests/${requestId}`);
    return response.data;
  },

  /**
   * PATCH /api/ngo/donation-requests/<request_id>/cancel
   * Cancel an NGO's own pending donation request.
   */
  async cancelDonationRequest(requestId) {
    const response = await api.patch(`/ngo/donation-requests/${requestId}/cancel`);
    return response.data;
  },

  /**
   * GET /api/ngo/pickups
   * Fetch pickup records for the authenticated NGO's approved requests.
   */
  async getPickups(params = {}) {
    const cleanParams = {};
    if (params.page) cleanParams.page = params.page;
    if (params.per_page) cleanParams.per_page = params.per_page;
    if (params.status && params.status.trim() !== '') {
      cleanParams.status = params.status.trim();
    }

    const response = await api.get('/ngo/pickups', { params: cleanParams });
    return response.data;
  },

  /**
   * GET /api/ngo/pickups/<pickup_id>
   * Fetch details of a specific pickup record belonging to the authenticated NGO.
   */
  async getPickupDetails(pickupId) {
    const response = await api.get(`/ngo/pickups/${pickupId}`);
    return response.data;
  },

  /**
   * PATCH /api/ngo/pickups/<pickup_id>/confirm
   * NGO submits the 6-digit OTP received in person from the donor to confirm collection.
   */
  async confirmPickup(pickupId, { otp, ngo_notes }) {
    const payload = {
      otp: String(otp).trim(),
    };

    if (ngo_notes && typeof ngo_notes === 'string' && ngo_notes.trim() !== '') {
      payload.ngo_notes = ngo_notes.trim();
    }

    const response = await api.patch(`/ngo/pickups/${pickupId}/confirm`, payload);
    return response.data;
  },

  /**
   * GET /api/ngo/food-listings
   * Browse available surplus food listings with pagination, category, city, and search.
   */
  async getAvailableFoodListings(params = {}) {
    const cleanParams = {};
    if (params.page) cleanParams.page = params.page;
    if (params.per_page) cleanParams.per_page = params.per_page;
    if (params.category && params.category.trim() !== '') {
      cleanParams.category = params.category.trim();
    }
    if (params.city && params.city.trim() !== '') {
      cleanParams.city = params.city.trim();
    }
    if (params.search && params.search.trim() !== '') {
      cleanParams.search = params.search.trim();
    }

    const response = await api.get('/ngo/food-listings', { params: cleanParams });
    return response.data;
  },

  /**
   * GET /api/ngo/food-listings/<listing_id>
   * Fetch full details of a single available food listing.
   */
  async getFoodListingDetails(listingId) {
    const response = await api.get(`/ngo/food-listings/${listingId}`);
    return response.data;
  },

  /**
   * GET /api/notifications
   * Fetch user notifications.
   */
  async getNotifications(params = {}) {
    const cleanParams = {};
    if (params.page) cleanParams.page = params.page;
    if (params.per_page) cleanParams.per_page = params.per_page;

    const response = await api.get('/notifications', { params: cleanParams });
    return response.data;
  },

  /**
   * Aggregate metrics and recent activity feeds for the NGO Dashboard.
   * Performs concurrent requests with graceful fallbacks.
   */
  async getDashboardSummary() {
    const [
      allRequestsRes,
      pendingRequestsRes,
      approvedRequestsRes,
      completedPickupsRes,
      upcomingPickupsRes,
      availableFoodRes,
      notificationsRes,
    ] = await Promise.allSettled([
      this.getDonationRequests({ page: 1, per_page: 5 }),
      this.getDonationRequests({ page: 1, per_page: 1, status: 'pending' }),
      this.getDonationRequests({ page: 1, per_page: 1, status: 'approved' }),
      this.getPickups({ page: 1, per_page: 1, status: 'completed' }),
      this.getPickups({ page: 1, per_page: 5, status: 'scheduled' }),
      this.getAvailableFoodListings({ page: 1, per_page: 1 }),
      this.getNotifications({ page: 1, per_page: 5 }),
    ]);

    const totalRequests =
      allRequestsRes.status === 'fulfilled'
        ? allRequestsRes.value?.pagination?.total_items ?? 0
        : 0;

    const recentRequests =
      allRequestsRes.status === 'fulfilled'
        ? allRequestsRes.value?.donation_requests ?? []
        : [];

    const pendingRequests =
      pendingRequestsRes.status === 'fulfilled'
        ? pendingRequestsRes.value?.pagination?.total_items ?? 0
        : 0;

    const approvedRequests =
      approvedRequestsRes.status === 'fulfilled'
        ? approvedRequestsRes.value?.pagination?.total_items ?? 0
        : 0;

    const completedPickups =
      completedPickupsRes.status === 'fulfilled'
        ? completedPickupsRes.value?.pagination?.total_items ?? 0
        : 0;

    const upcomingPickups =
      upcomingPickupsRes.status === 'fulfilled'
        ? upcomingPickupsRes.value?.pickups ?? []
        : [];

    const availableSurplusCount =
      availableFoodRes.status === 'fulfilled'
        ? availableFoodRes.value?.total ?? availableFoodRes.value?.pagination?.total_items ?? 0
        : 0;

    const recentNotifications =
      notificationsRes.status === 'fulfilled'
        ? notificationsRes.value?.notifications ?? []
        : [];

    return {
      totalRequests,
      pendingRequests,
      approvedRequests,
      completedPickups,
      availableSurplusCount,
      recentRequests,
      upcomingPickups,
      recentNotifications,
    };
  },
};

export default ngoService;
