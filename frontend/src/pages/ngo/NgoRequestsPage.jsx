import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import ngoService, { REQUEST_STATUSES } from '../../services/ngoService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

// Helper to format ISO date nicely
const formatDisplayDate = (isoString) => {
  if (!isoString) return 'Not set';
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

// Status styling helper
const getStatusConfig = (status) => {
  switch (status?.toLowerCase()) {
    case 'pending':
      return {
        label: 'Pending Review',
        className: 'bg-amber-50 text-amber-800 border-amber-200 ring-amber-500/20',
        dotClass: 'bg-amber-500 animate-pulse',
      };
    case 'approved':
      return {
        label: 'Approved',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200 ring-emerald-500/20',
        dotClass: 'bg-emerald-500',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        className: 'bg-rose-50 text-rose-800 border-rose-200 ring-rose-500/20',
        dotClass: 'bg-rose-500',
      };
    case 'cancelled':
      return {
        label: 'Cancelled',
        className: 'bg-slate-100 text-slate-700 border-slate-200 ring-slate-500/20',
        dotClass: 'bg-slate-400',
      };
    case 'completed':
      return {
        label: 'Completed',
        className: 'bg-purple-50 text-purple-800 border-purple-200 ring-purple-500/20',
        dotClass: 'bg-purple-500',
      };
    default:
      return {
        label: status || 'Unknown',
        className: 'bg-slate-50 text-slate-700 border-slate-200',
        dotClass: 'bg-slate-400',
      };
  }
};

export const NgoRequestsPage = () => {
  const { profile } = useAuth();

  // Requests List State
  const [requests, setRequests] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successNotice, setSuccessNotice] = useState(null);

  // Filters & Pagination
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [perPage] = useState(10);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Modal State
  // modalType: null | 'details' | 'cancelConfirm'
  const [modalType, setModalType] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState(null);

  // Fetch donation requests from GET /api/ngo/donation-requests
  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        per_page: perPage,
      };
      if (statusFilter && statusFilter.trim() !== '') {
        params.status = statusFilter.trim();
      }

      const res = await ngoService.getDonationRequests(params);
      setRequests(res.donation_requests || []);
      setTotalPages(res.pagination?.total_pages || 1);
      setTotalCount(res.pagination?.total_items || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load donation requests. Please check your connection and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, perPage, statusFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  // Open Details Modal
  const openDetailsModal = async (req) => {
    setSelectedRequest(req);
    setActionError(null);
    setModalType('details');

    try {
      const res = await ngoService.getDonationRequestDetails(req.id);
      if (res?.donation_request) {
        setSelectedRequest(res.donation_request);
      }
    } catch {
      // Gracefully maintain already loaded card data
    }
  };

  // Open Cancel Confirmation Modal
  const openCancelModal = (req) => {
    setSelectedRequest(req);
    setActionError(null);
    setModalType('cancelConfirm');
  };

  // Close any active modal
  const closeModal = () => {
    setModalType(null);
    setSelectedRequest(null);
    setActionError(null);
  };

  // Execute Cancellation
  const handleConfirmCancel = async () => {
    if (!selectedRequest || actionLoading) return;

    setActionLoading(true);
    setActionError(null);

    try {
      const res = await ngoService.cancelDonationRequest(selectedRequest.id);
      setSuccessNotice(res.message || 'Donation request cancelled successfully.');

      // Update in local state
      setRequests((prev) =>
        prev.map((r) =>
          r.id === selectedRequest.id ? { ...r, status: 'cancelled' } : r
        )
      );

      closeModal();
      fetchRequests();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          'Failed to cancel donation request. Only pending requests can be cancelled.'
      );
    } finally {
      setActionLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              My Food Requests
            </h1>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-blue-50 text-blue-800 border border-blue-200 shadow-2xs">
              {totalCount} Total
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Monitor the status of your surplus food claim requests, review donor feedback, and coordinate collection preparation.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/ngo/browse-food"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs sm:text-sm shadow-xs transition-colors"
          >
            <span>🔍</span> Browse Surplus Food
          </Link>

          <button
            onClick={fetchRequests}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            title="Refresh requests"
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

      {/* 2. Filter Tabs & Status Bar */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          {REQUEST_STATUSES.map((status) => {
            const isActive = statusFilter === status.value;
            return (
              <button
                key={status.value}
                onClick={() => {
                  setStatusFilter(status.value);
                  setPage(1);
                }}
                className={`px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-slate-900 text-white shadow-xs'
                    : 'bg-slate-50 text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                {status.label}
              </button>
            );
          })}
        </div>

        {statusFilter && (
          <button
            onClick={() => {
              setStatusFilter('');
              setPage(1);
            }}
            className="text-xs font-semibold text-emerald-600 hover:text-emerald-700 underline"
          >
            Clear Filter
          </button>
        )}
      </div>

      {/* 3. Main Requests List Feed */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200/80">
          <LoadingSpinner size="lg" color="emerald" />
          <p className="text-sm font-medium text-slate-500">Loading your food requests...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <ErrorMessage message={error} retry={fetchRequests} />
        </div>
      ) : requests.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center shadow-xs">
          <EmptyState
            title={statusFilter ? `No ${statusFilter} requests found` : 'No donation requests yet'}
            description={
              statusFilter
                ? `You have no requests matching the filter "${statusFilter}". Try selecting a different status.`
                : 'Browse available surplus food listings and submit your first claim request to partner donors.'
            }
            icon={
              <div className="w-16 h-16 mx-auto rounded-2xl bg-blue-50 text-blue-700 flex items-center justify-center text-3xl">
                📋
              </div>
            }
          />
          <div className="mt-4">
            <Link
              to="/ngo/browse-food"
              className="inline-flex items-center gap-1.5 px-5 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs sm:text-sm font-bold shadow-xs transition-colors"
            >
              <span>🔍</span> Browse Surplus Food
            </Link>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const statusConfig = getStatusConfig(req.status);
            const listing = req.food_listing;
            const isPending = req.status === 'pending';
            const unit = req.listing_unit || listing?.unit || 'units';

            return (
              <div
                key={req.id}
                className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left Column: Request & Listing Overview */}
                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                        Request #{req.id}
                      </span>
                      {(req.listing_category || listing?.category) && (
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800 capitalize">
                          {req.listing_category || listing?.category}
                        </span>
                      )}
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ring-1 ${statusConfig.className}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotClass}`} />
                        {statusConfig.label}
                      </span>
                    </div>

                    <h3 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                      {req.listing_title || listing?.title || 'Surplus Food Donation'}
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1 text-sm text-slate-600">
                      <div>
                        <span className="text-xs text-slate-400 block font-medium">Food Donor</span>
                        <span className="font-semibold text-slate-800">
                          {req.donor_organization_name || 'Verified Food Donor'}
                        </span>
                        {req.donor_city && (
                          <span className="text-xs text-slate-500 block">📍 {req.donor_city}</span>
                        )}
                      </div>

                      <div>
                        <span className="text-xs text-slate-400 block font-medium">Claimed Portion</span>
                        <span className="font-bold text-emerald-700">
                          {req.requested_quantity} {unit}
                        </span>
                        {(req.listing_available_quantity !== undefined || listing?.available_quantity !== undefined) && (
                          <span className="text-xs text-slate-400 block">
                            available: {req.listing_available_quantity ?? listing?.available_quantity} {unit}
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="text-xs text-slate-400 block font-medium">Submission Date</span>
                        <span className="font-semibold text-slate-800">
                          {formatDisplayDate(req.created_at)}
                        </span>
                      </div>
                    </div>

                    {/* Additional Milestones & Notes */}
                    <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500 border-t border-slate-100">
                      {(req.listing_pickup_deadline || listing?.pickup_deadline) && (
                        <span>
                          <strong className="text-slate-600">Pickup Deadline:</strong>{' '}
                          {formatDisplayDate(req.listing_pickup_deadline || listing?.pickup_deadline)}
                        </span>
                      )}
                      {(req.listing_expiry_time || listing?.expiry_time) && (
                        <span>
                          <strong className="text-slate-600">Expiry Time:</strong>{' '}
                          {formatDisplayDate(req.listing_expiry_time || listing?.expiry_time)}
                        </span>
                      )}
                      {req.request_notes && (
                        <span className="italic truncate max-w-md">
                          <strong>My Note:</strong> "{req.request_notes}"
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Actions */}
                  <div className="flex flex-row lg:flex-col items-center justify-end gap-2.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <button
                      onClick={() => openDetailsModal(req)}
                      className="flex-1 lg:flex-initial w-full px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors border border-slate-200"
                    >
                      View Details
                    </button>

                    {isPending && (
                      <button
                        onClick={() => openCancelModal(req)}
                        className="flex-1 lg:flex-initial w-full px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors border border-rose-200"
                      >
                        Cancel Request
                      </button>
                    )}

                    {req.status === 'approved' && (
                      <Link
                        to="/ngo/pickups"
                        className="flex-1 lg:flex-initial w-full text-center px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs transition-colors"
                      >
                        Collection Info →
                      </Link>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-4 mt-6">
              <span className="text-xs sm:text-sm text-slate-500 font-medium">
                Page <span className="font-bold text-slate-800">{page}</span> of{' '}
                <span className="font-bold text-slate-800">{totalPages}</span> ({totalCount} total requests)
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
      {/* MODAL 1: REQUEST DETAILS VIEW                            */}
      {/* ======================================================== */}
      {modalType === 'details' && selectedRequest && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-slate-900">Request #{selectedRequest.id}</h2>
                  {(() => {
                    const statusConfig = getStatusConfig(selectedRequest.status);
                    return (
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusConfig.className}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotClass}`} />
                        {statusConfig.label}
                      </span>
                    );
                  })()}
                </div>
                <p className="text-xs text-slate-500 mt-0.5">
                  Submitted {formatDisplayDate(selectedRequest.created_at)}
                </p>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Claim Portion Banner */}
              <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-100 flex items-center justify-between">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-800/80 block">
                    Claimed Food Portion
                  </span>
                  <div className="text-2xl font-black text-emerald-900 mt-0.5">
                    {selectedRequest.requested_quantity}{' '}
                    {selectedRequest.listing_unit || selectedRequest.food_listing?.unit || 'units'}
                  </div>
                </div>

                <div className="text-right text-xs text-emerald-800">
                  <span className="font-semibold block">Request Status:</span>
                  <span className="capitalize font-bold text-sm">{selectedRequest.status}</span>
                </div>
              </div>

              {/* Food Listing Details */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-3">
                <h4 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                  Associated Food Listing
                </h4>
                <div className="text-base font-bold text-slate-900">
                  {selectedRequest.listing_title || selectedRequest.food_listing?.title}
                </div>

                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 pt-1">
                  <div>
                    <span className="text-slate-400 block font-medium">Donor Organization</span>
                    <span className="font-semibold text-slate-800">
                      {selectedRequest.donor_organization_name || 'Verified Establishment'}
                    </span>
                    {selectedRequest.donor_city && (
                      <span className="text-xs text-slate-500 block">📍 {selectedRequest.donor_city}</span>
                    )}
                  </div>

                  <div>
                    <span className="text-slate-400 block font-medium">Total Published</span>
                    <span className="font-semibold text-slate-800">
                      {selectedRequest.listing_total_quantity ?? selectedRequest.food_listing?.total_quantity ?? 'N/A'}{' '}
                      {selectedRequest.listing_unit || selectedRequest.food_listing?.unit}
                    </span>
                  </div>
                </div>

                {selectedRequest.food_listing?.storage_handling_instructions && (
                  <div className="text-xs text-slate-600 pt-2 border-t border-slate-200/60">
                    <span className="text-slate-400 block font-medium">Handling Instructions</span>
                    <p className="mt-0.5 text-slate-700">
                      {selectedRequest.food_listing.storage_handling_instructions}
                    </p>
                  </div>
                )}
              </div>

              {/* Coordination Milestones */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                  Timelines & Milestones
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block">Listing Pickup Deadline</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {formatDisplayDate(
                        selectedRequest.listing_pickup_deadline ||
                          selectedRequest.food_listing?.pickup_deadline
                      )}
                    </span>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block">Listing Expiry Time</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {formatDisplayDate(
                        selectedRequest.listing_expiry_time ||
                          selectedRequest.food_listing?.expiry_time
                      )}
                    </span>
                  </div>
                </div>
              </div>

              {/* Request Notes */}
              {selectedRequest.request_notes && (
                <div className="space-y-2">
                  <h4 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                    My Request Notes
                  </h4>
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 italic">
                    "{selectedRequest.request_notes}"
                  </div>
                </div>
              )}

              {/* Privacy Notice */}
              <div className="p-4 rounded-2xl bg-slate-900 text-white text-xs space-y-1.5 shadow-sm">
                <div className="flex items-center gap-2 font-bold text-amber-400">
                  <span>🔒</span> Handover Verification Protocol
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Upon donor approval, a collection window will be set and a verification OTP created. The exact street address and pickup instructions will be available in your Pickups portal.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              {selectedRequest.status === 'pending' ? (
                <button
                  onClick={() => {
                    const r = selectedRequest;
                    closeModal();
                    openCancelModal(r);
                  }}
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-rose-50 border border-rose-200 text-rose-700 hover:bg-rose-100 transition-colors"
                >
                  Cancel Request
                </button>
              ) : selectedRequest.status === 'approved' ? (
                <Link
                  to="/ngo/pickups"
                  className="px-4 py-2 text-xs font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 shadow-2xs transition-colors"
                >
                  Go to Collection Pickups →
                </Link>
              ) : (
                <div />
              )}

              <button
                onClick={closeModal}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: CONFIRM REQUEST CANCELLATION (PATCH /cancel)     */}
      {/* ======================================================== */}
      {modalType === 'cancelConfirm' && selectedRequest && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-rose-50 text-rose-600 flex items-center justify-center shrink-0">
                  <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 9v2m0 4h.01m-6.938 4h13.856c1.54 0 2.502-1.667 1.732-3L13.732 4c-.77-1.333-2.694-1.333-3.464 0L3.34 16c-.77 1.333.192 3 1.732 3z"
                    />
                  </svg>
                </div>
                <div>
                  <h2 className="text-lg font-black text-slate-900">Cancel Donation Request</h2>
                  <p className="text-xs text-slate-500">Confirm cancellation of Request #{selectedRequest.id}</p>
                </div>
              </div>
              <button
                onClick={closeModal}
                disabled={actionLoading}
                className="text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-slate-100 transition-colors disabled:opacity-40"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200/80 text-rose-800 text-xs leading-relaxed space-y-1">
                <strong className="block font-bold">Are you sure?</strong>
                <p>
                  This will cancel your pending claim for{' '}
                  <strong className="text-slate-900">
                    {selectedRequest.requested_quantity}{' '}
                    {selectedRequest.listing_unit || selectedRequest.food_listing?.unit || 'units'}
                  </strong>{' '}
                  of "{selectedRequest.listing_title || selectedRequest.food_listing?.title}". The donor will no longer consider this request.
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
                onClick={closeModal}
                disabled={actionLoading}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                Keep Request
              </button>
              <button
                type="button"
                onClick={handleConfirmCancel}
                disabled={actionLoading}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 transition-colors shadow-xs"
              >
                {actionLoading ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Cancelling...</span>
                  </>
                ) : (
                  'Yes, Cancel Request'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default NgoRequestsPage;
