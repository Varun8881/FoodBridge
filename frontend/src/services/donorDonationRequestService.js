import api from './api';

export const REQUEST_STATUSES = [
  { value: '', label: 'All Requests' },
  { value: 'pending', label: 'Pending Review' },
  { value: 'approved', label: 'Approved' },
  { value: 'rejected', label: 'Rejected' },
  { value: 'completed', label: 'Completed' },
  { value: 'cancelled', label: 'Cancelled' },
];

/**
 * Service handling Donor Donation Requests management, approvals, and rejections.
 */
export const donorDonationRequestService = {
  /**
   * GET /api/donor/donation-requests
   * Retrieve donation requests submitted on the authenticated donor's food listings.
   * Supports page, per_page, status, food_listing_id.
   */
  async getDonationRequests(params = {}) {
    const response = await api.get('/donor/donation-requests', { params });
    return response.data;
  },

  /**
   * GET /api/donor/donation-requests/<request_id>
   * Retrieve full details of a single donation request.
   */
  async getRequestDetails(requestId) {
    const response = await api.get(`/donor/donation-requests/${requestId}`);
    return response.data;
  },

  /**
   * PATCH /api/donor/donation-requests/<request_id>/approve
   * Approve a pending donation request.
   * Atomically locks stock, deducts quantity, creates PickupRecord, and returns plain OTP once.
   */
  async approveRequest(requestId) {
    const response = await api.patch(`/donor/donation-requests/${requestId}/approve`);
    return response.data;
  },

  /**
   * PATCH /api/donor/donation-requests/<request_id>/reject
   * Reject a pending donation request without decrementing stock.
   */
  async rejectRequest(requestId) {
    const response = await api.patch(`/donor/donation-requests/${requestId}/reject`);
    return response.data;
  },
};

export default donorDonationRequestService;
