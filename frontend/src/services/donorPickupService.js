import api from './api';

export const PICKUP_STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'scheduled', label: 'Scheduled' },
  { value: 'completed', label: 'Completed' },
  { value: 'failed', label: 'Failed' },
  { value: 'expired', label: 'Expired' },
];

/**
 * Service for Donor Pickup and Handover Coordination.
 * Interacts with backend Phase 7A donor pickup endpoints.
 */
export const donorPickupService = {
  /**
   * GET /api/donor/pickups
   * Retrieves pickup records associated with the authenticated donor's listings.
   * Supports page, per_page, status.
   */
  async getPickups(params = {}) {
    const cleanParams = {};
    if (params.page) cleanParams.page = params.page;
    if (params.per_page) cleanParams.per_page = params.per_page;
    if (params.status && params.status.trim() !== '') {
      cleanParams.status = params.status.trim();
    }

    const response = await api.get('/donor/pickups', { params: cleanParams });
    return response.data;
  },

  /**
   * GET /api/donor/pickups/<pickup_id>
   * Retrieves complete details of a single pickup record.
   */
  async getPickupDetails(pickupId) {
    const response = await api.get(`/donor/pickups/${pickupId}`);
    return response.data;
  },

  /**
   * PATCH /api/donor/pickups/<pickup_id>/schedule
   * Sets or reschedules the agreed pickup time and optional donor notes.
   * Strict schema validation: scheduled_pickup_time (ISO), donor_notes (optional).
   */
  async schedulePickup(pickupId, { scheduled_pickup_time, donor_notes }) {
    const payload = {
      scheduled_pickup_time,
    };
    if (donor_notes && donor_notes.trim() !== '') {
      payload.donor_notes = donor_notes.trim();
    }

    const response = await api.patch(`/donor/pickups/${pickupId}/schedule`, payload);
    return response.data;
  },

  /**
   * PATCH /api/donor/pickups/<pickup_id>/fail
   * Marks a scheduled pickup as failed with optional donor reason notes.
   */
  async failPickup(pickupId, donorNotes = '') {
    const payload = {};
    if (donorNotes && donorNotes.trim() !== '') {
      payload.donor_notes = donorNotes.trim();
    }

    const response = await api.patch(`/donor/pickups/${pickupId}/fail`, payload);
    return response.data;
  },
};

export default donorPickupService;
