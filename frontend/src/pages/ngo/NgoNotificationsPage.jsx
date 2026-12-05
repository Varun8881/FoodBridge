import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useNotifications from '../../hooks/useNotifications';
import notificationService, { NOTIFICATION_FILTERS } from '../../services/notificationService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

// Helper to format ISO date nicely
const formatDisplayDate = (isoString) => {
  if (!isoString) return 'Just now';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleString(undefined, {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
};

// Helper for Notification Type badges tailored for NGO context
const getTypeBadge = (type) => {
  switch (type?.toLowerCase()) {
    case 'donation_request':
      return {
        label: 'Donation Request',
        icon: '📥',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'pickup':
      return {
        label: 'Pickup & Collection',
        icon: '🚚',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
    case 'general':
      return {
        label: 'Organization Notice',
        icon: '🔔',
        className: 'bg-blue-50 text-blue-800 border-blue-200',
      };
    default:
      return {
        label: type ? type.replace(/_/g, ' ') : 'System Alert',
        icon: '📣',
        className: 'bg-slate-50 text-slate-700 border-slate-200',
      };
  }
};

export const NgoNotificationsPage = () => {
  const { profile } = useAuth();
  const { unreadCount, fetchUnreadCount, decrementUnreadCount, setUnreadCount } = useNotifications();

  // Notifications List State
  const [notifications, setNotifications] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successNotice, setSuccessNotice] = useState(null);

  // Filters & Pagination
  const [activeFilter, setActiveFilter] = useState('all'); // 'all' | 'unread' | 'read'
  const [page, setPage] = useState(1);
  const [perPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Action States
  const [readingId, setReadingId] = useState(null);
  const [actionError, setActionError] = useState(null);
  const [showMarkAllConfirm, setShowMarkAllConfirm] = useState(false);
  const [markingAllLoading, setMarkingAllLoading] = useState(false);

  // Fetch notifications from GET /api/notifications
  const fetchNotifications = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        per_page: perPage,
      };

      if (activeFilter === 'unread') {
        params.is_read = false;
      } else if (activeFilter === 'read') {
        params.is_read = true;
      }

      const res = await notificationService.getNotifications(params);
      setNotifications(res.notifications || []);
      setTotalPages(res.pagination?.total_pages || 1);
      setTotalCount(res.pagination?.total_items || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load notifications. Please check your connection and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, perPage, activeFilter]);

  // Initial and reactive load
  useEffect(() => {
    fetchNotifications();
  }, [fetchNotifications]);

  // Mark a single notification as read
  const handleMarkAsRead = async (notificationId) => {
    if (readingId) return;

    setReadingId(notificationId);
    setActionError(null);

    try {
      await notificationService.markAsRead(notificationId);

      // Optimistically update local notification state
      setNotifications((prev) =>
        prev.map((n) => (n.id === notificationId ? { ...n, is_read: true } : n))
      );

      // Decrement unread count and refresh live unread count
      decrementUnreadCount(1);
      fetchUnreadCount();

      // If viewing unread-only filter, refresh to keep list view consistent
      if (activeFilter === 'unread') {
        fetchNotifications();
      }
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Failed to mark notification as read.'
      );
    } finally {
      setReadingId(null);
    }
  };

  // Mark all notifications as read
  const handleConfirmMarkAllAsRead = async () => {
    if (markingAllLoading) return;

    setMarkingAllLoading(true);
    setActionError(null);

    try {
      const res = await notificationService.markAllAsRead();
      const updated = res.updated_count ?? 0;

      // Update local state to read
      setNotifications((prev) => prev.map((n) => ({ ...n, is_read: true })));
      setUnreadCount(0);
      setShowMarkAllConfirm(false);

      setSuccessNotice(
        updated > 0
          ? `Marked ${updated} notification${updated === 1 ? '' : 's'} as read.`
          : 'All notifications are marked as read.'
      );

      // Re-fetch to keep pagination and state synced
      fetchNotifications();
      fetchUnreadCount();
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Failed to mark all notifications as read.'
      );
    } finally {
      setMarkingAllLoading(false);
    }
  };

  const hasUnread = unreadCount > 0 || notifications.some((n) => !n.is_read);

  // Helper to determine contextual action link for NGO users
  const renderContextualLink = (notification) => {
    const type = notification.type?.toLowerCase();
    const title = notification.title?.toLowerCase() || '';

    if (type === 'donation_request' || title.includes('request') || title.includes('claim')) {
      return (
        <Link
          to="/ngo/requests"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-700 hover:text-amber-900 bg-amber-50 hover:bg-amber-100 px-3 py-1.5 rounded-lg border border-amber-200 transition-colors shadow-2xs mt-1"
        >
          <span>View in My Requests</span>
          <span aria-hidden="true">→</span>
        </Link>
      );
    }

    if (type === 'pickup' || title.includes('pickup') || title.includes('otp') || title.includes('handover') || title.includes('collection')) {
      return (
        <Link
          to="/ngo/pickups"
          className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-700 hover:text-emerald-900 bg-emerald-50 hover:bg-emerald-100 px-3 py-1.5 rounded-lg border border-emerald-200 transition-colors shadow-2xs mt-1"
        >
          <span>View in Pickups & Collection</span>
          <span aria-hidden="true">→</span>
        </Link>
      );
    }

    return null;
  };

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              NGO Notifications
            </h1>
            {unreadCount > 0 ? (
              <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-black bg-amber-100 text-amber-900 border border-amber-200 shadow-xs">
                <span className="w-2 h-2 rounded-full bg-amber-500 animate-pulse" />
                {unreadCount} Unread
              </span>
            ) : (
              <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-semibold bg-slate-100 text-slate-600 border border-slate-200">
                All Caught Up
              </span>
            )}
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-xl leading-relaxed">
            Live updates on donation claim approvals, pickup coordination, OTP generation, and organization announcements.
          </p>
        </div>

        <div className="flex items-center gap-2.5 w-full sm:w-auto">
          {hasUnread && (
            <button
              onClick={() => setShowMarkAllConfirm(true)}
              className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs sm:text-sm font-bold text-emerald-800 hover:bg-emerald-100 transition-colors shadow-xs"
            >
              <svg className="w-4 h-4 text-emerald-700" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
              Mark All as Read
            </button>
          )}

          <button
            onClick={() => {
              fetchNotifications();
              fetchUnreadCount();
            }}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            title="Refresh notifications"
          >
            <svg
              className={`w-4 h-4 text-slate-500 ${loading ? 'animate-spin' : ''}`}
              fill="none"
              viewBox="0 0 24 24"
              stroke="currentColor"
            >
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M4 4v5h.582m15.356 2A8.001 8.001 0 004.582 9m0 0H9m11 11v-5h-.581m0 0a8.003 8.003 0 01-15.357-2m15.357 2H15"
              />
            </svg>
            Refresh
          </button>
        </div>
      </div>

      {/* Success Notification Alert */}
      {successNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start justify-between gap-3 shadow-xs animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <svg className="w-5 h-5 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="font-semibold">{successNotice}</span>
          </div>
          <button
            onClick={() => setSuccessNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Global Action Error Alert */}
      {actionError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start justify-between gap-3 shadow-xs">
          <span>{actionError}</span>
          <button
            onClick={() => setActionError(null)}
            className="text-rose-700 hover:text-rose-900 font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter Tabs Bar */}
      <div className="bg-white p-3 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex items-center gap-1.5 sm:gap-2">
          {NOTIFICATION_FILTERS.map((f) => {
            const isActive = activeFilter === f.value;
            return (
              <button
                key={f.value}
                onClick={() => {
                  setActiveFilter(f.value);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {f.label}
              </button>
            );
          })}
        </div>

        <div className="text-xs text-slate-500 font-medium px-2">
          Showing {notifications.length} of {totalCount}
        </div>
      </div>

      {/* Main Content Feed */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <LoadingSpinner size="lg" color="emerald" />
          <p className="text-sm font-medium text-slate-500">Loading notifications...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <ErrorMessage message={error} retry={fetchNotifications} />
        </div>
      ) : notifications.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center shadow-xs">
          <EmptyState
            title={
              activeFilter === 'unread'
                ? 'No unread notifications'
                : activeFilter === 'read'
                ? 'No read notifications'
                : 'No notifications yet'
            }
            description={
              activeFilter === 'unread'
                ? 'You are completely caught up! We will notify you when donors review your requests or schedule collections.'
                : 'Activity alerts regarding your donation claims, OTP generation, and pickup collections will be recorded here.'
            }
            icon={
              <div className="w-16 h-16 mx-auto rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-3xl">
                🔔
              </div>
            }
          />
        </div>
      ) : (
        <div className="space-y-3">
          {notifications.map((notification) => {
            const typeConfig = getTypeBadge(notification.type);
            const isUnread = !notification.is_read;
            const isProcessingThis = readingId === notification.id;

            return (
              <div
                key={notification.id}
                className={`rounded-3xl border p-5 sm:p-6 transition-all shadow-xs ${
                  isUnread
                    ? 'bg-white border-emerald-300 ring-2 ring-emerald-500/10 hover:shadow-md'
                    : 'bg-slate-50/70 border-slate-200 hover:bg-white'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-4">
                  {/* Left: Icon, Type, Content */}
                  <div className="flex items-start gap-3.5 flex-1 min-w-0">
                    <div
                      className={`w-10 h-10 rounded-2xl flex items-center justify-center text-lg shrink-0 border ${typeConfig.className}`}
                    >
                      {typeConfig.icon}
                    </div>

                    <div className="space-y-2 flex-1 min-w-0">
                      <div className="flex flex-wrap items-center gap-2">
                        <span
                          className={`text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md border ${typeConfig.className}`}
                        >
                          {typeConfig.label}
                        </span>

                        {isUnread ? (
                          <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-[11px] font-bold bg-amber-100 text-amber-900 border border-amber-200">
                            <span className="w-1.5 h-1.5 rounded-full bg-amber-500 animate-pulse" />
                            Unread
                          </span>
                        ) : (
                          <span className="inline-flex items-center px-2 py-0.5 rounded-full text-[11px] font-medium bg-slate-200/60 text-slate-600">
                            Read
                          </span>
                        )}

                        <span className="text-xs text-slate-400 font-medium">
                          • {formatDisplayDate(notification.created_at)}
                        </span>
                      </div>

                      <h3
                        className={`text-base sm:text-lg leading-snug break-words ${
                          isUnread ? 'font-black text-slate-900' : 'font-bold text-slate-700'
                        }`}
                      >
                        {notification.title}
                      </h3>

                      <p className="text-sm text-slate-600 leading-relaxed whitespace-pre-line">
                        {notification.message}
                      </p>

                      {/* Contextual Action Link */}
                      <div className="pt-1">
                        {renderContextualLink(notification)}
                      </div>
                    </div>
                  </div>

                  {/* Right: Actions */}
                  {isUnread && (
                    <div className="shrink-0 self-start sm:self-center pt-2 sm:pt-0">
                      <button
                        onClick={() => handleMarkAsRead(notification.id)}
                        disabled={isProcessingThis}
                        className="inline-flex items-center gap-1.5 px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-emerald-50 hover:border-emerald-300 text-xs font-bold text-slate-700 hover:text-emerald-800 transition-colors shadow-2xs disabled:opacity-50"
                        title="Mark as read"
                      >
                        {isProcessingThis ? (
                          <>
                            <LoadingSpinner size="sm" color="emerald" />
                            <span>Updating...</span>
                          </>
                        ) : (
                          <>
                            <svg
                              className="w-3.5 h-3.5 text-emerald-600"
                              fill="none"
                              viewBox="0 0 24 24"
                              stroke="currentColor"
                            >
                              <path
                                strokeLinecap="round"
                                strokeLinejoin="round"
                                strokeWidth={2}
                                d="M5 13l4 4L19 7"
                              />
                            </svg>
                            <span>Mark Read</span>
                          </>
                        )}
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-4 mt-4">
              <span className="text-xs sm:text-sm text-slate-500 font-medium">
                Page <span className="font-bold text-slate-800">{page}</span> of{' '}
                <span className="font-bold text-slate-800">{totalPages}</span> ({totalCount} total)
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => setPage((p) => Math.max(p - 1, 1))}
                  disabled={page <= 1}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  onClick={() => setPage((p) => Math.min(p + 1, totalPages))}
                  disabled={page >= totalPages}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* CONFIRMATION MODAL: MARK ALL AS READ                     */}
      {/* ======================================================== */}
      {showMarkAllConfirm && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            <div className="p-6 space-y-4">
              <div className="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-2xl mx-auto">
                ✓
              </div>

              <div className="text-center space-y-1">
                <h3 className="text-lg font-black text-slate-900">Mark All as Read?</h3>
                <p className="text-xs text-slate-500 leading-relaxed max-w-xs mx-auto">
                  All unread alerts will be acknowledged and your unread notification counter will be reset.
                </p>
              </div>

              {actionError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                  {actionError}
                </div>
              )}
            </div>

            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={() => setShowMarkAllConfirm(false)}
                disabled={markingAllLoading}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmMarkAllAsRead}
                disabled={markingAllLoading}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-50 transition-colors shadow-xs"
              >
                {markingAllLoading ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Updating...</span>
                  </>
                ) : (
                  'Yes, Mark All'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NgoNotificationsPage;
