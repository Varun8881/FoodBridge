import api from './api';

export const NOTIFICATION_FILTERS = [
  { value: 'all', label: 'All Notifications' },
  { value: 'unread', label: 'Unread Only', is_read: false },
  { value: 'read', label: 'Read Only', is_read: true },
];

/**
 * Service for Notification management.
 * Interacts with backend Phase 7B /api/notifications endpoints.
 */
export const notificationService = {
  /**
   * GET /api/notifications
   * Retrieves paginated notifications for the authenticated user.
   * Query params: page, per_page, is_read (optional boolean)
   */
  async getNotifications(params = {}) {
    const cleanParams = {};
    if (params.page) cleanParams.page = params.page;
    if (params.per_page) cleanParams.per_page = params.per_page;

    // Only attach is_read if explicitly boolean true or false
    if (typeof params.is_read === 'boolean') {
      cleanParams.is_read = params.is_read;
    }

    const response = await api.get('/notifications', { params: cleanParams });
    return response.data;
  },

  /**
   * GET /api/notifications/unread-count
   * Retrieves total unread notification count for authenticated user.
   */
  async getUnreadCount() {
    const response = await api.get('/notifications/unread-count');
    return response.data;
  },

  /**
   * PATCH /api/notifications/<notification_id>/read
   * Marks a specific notification as read.
   */
  async markAsRead(notificationId) {
    const response = await api.patch(`/notifications/${notificationId}/read`);
    return response.data;
  },

  /**
   * PATCH /api/notifications/read-all
   * Marks all unread notifications for the authenticated user as read.
   */
  async markAllAsRead() {
    const response = await api.patch('/notifications/read-all');
    return response.data;
  },
};

export default notificationService;
