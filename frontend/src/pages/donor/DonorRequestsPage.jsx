import React, { useState, useEffect, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import donorDonationRequestService, {
  REQUEST_STATUSES,
} from '../../services/donorDonationRequestService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

// Helper to format ISO date nicely
const formatDisplayDate = (isoString) => {
  if (!isoString) return 'N/A';
  try {
    const d = new Date(isoString);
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

export const DonorRequestsPage = () => {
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
  // modalType: null | 'details' | 'approveConfirm' | 'rejectConfirm' | 'otpDisplay'
  const [modalType, setModalType] = useState(null);
  const [selectedRequest, setSelectedRequest] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState(null);

  // Transient Plaintext OTP (strictly in React memory only; never in localStorage or context)
  const [otpInfo, setOtpInfo] = useState(null);
  const [copiedOtp, setCopiedOtp] = useState(false);

  // Fetch donation requests from GET /api/donor/donation-requests
  const fetchRequests = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        per_page: perPage,
      };
      if (statusFilter) {
        params.status = statusFilter;
      }

      const res = await donorDonationRequestService.getDonationRequests(params);
      setRequests(res.donation_requests || []);
      setTotalPages(res.pagination?.total_pages || 1);
      setTotalCount(res.pagination?.total_items || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load donation requests. Please check your network and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, perPage, statusFilter]);

  useEffect(() => {
    fetchRequests();
  }, [fetchRequests]);

  // Open Details Modal
  const openDetailsModal = (req) => {
    setSelectedRequest(req);
    setActionError(null);
    setModalType('details');
  };

  // Open Approval Confirmation
  const openApproveModal = (req) => {
    setSelectedRequest(req);
    setActionError(null);
    setModalType('approveConfirm');
  };

  // Open Rejection Confirmation
  const openRejectModal = (req) => {
    setSelectedRequest(req);
    setActionError(null);
    setModalType('rejectConfirm');
  };

  // Close any modal
  const closeModal = () => {
    setModalType(null);
    setSelectedRequest(null);
    setActionError(null);
    // Explicitly wipe OTP memory when closing OTP modal
    setOtpInfo(null);
    setCopiedOtp(false);
  };

  // Execute Approval
  const handleConfirmApprove = async () => {
    if (!selectedRequest || actionLoading) return;

    setActionLoading(true);
    setActionError(null);

    try {
      const res = await donorDonationRequestService.approveRequest(selectedRequest.id);

      // Extract plain OTP and expiry returned by backend
      const plainOtp = res.otp;
      const otpExpiresAt = res.otp_expires_at;
      const updatedReq = res.donation_request || selectedRequest;

      // Set transient OTP for immediate one-time display modal
      setOtpInfo({
        otp: plainOtp,
        expiresAt: otpExpiresAt,
        request: updatedReq,
      });

      setSuccessNotice(
        `Donation request #${selectedRequest.id} approved! Collection OTP generated.`
      );

      // Open the OTP Display modal
      setModalType('otpDisplay');

      // Refresh listings and requests directory
      fetchRequests();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          'Failed to approve donation request. Please ensure sufficient stock remains.'
      );
    } finally {
      setActionLoading(false);
    }
  };

  // Execute Rejection
  const handleConfirmReject = async () => {
    if (!selectedRequest || actionLoading) return;

    setActionLoading(true);
    setActionError(null);

    try {
      await donorDonationRequestService.rejectRequest(selectedRequest.id);
      setSuccessNotice(`Donation request #${selectedRequest.id} has been declined.`);
      closeModal();
      fetchRequests();
    } catch (err) {
      setActionError(
        err.response?.data?.message || 'Failed to reject donation request. Please retry.'
      );
    } finally {
      setActionLoading(false);
    }
  };

  // Copy OTP to clipboard
  const handleCopyOtp = () => {
    if (!otpInfo?.otp) return;
    navigator.clipboard.writeText(otpInfo.otp);
    setCopiedOtp(true);
    setTimeout(() => setCopiedOtp(false), 2500);
  };

  // Status Badge Helper
  const getStatusBadge = (status) => {
    switch (status) {
      case 'pending':
        return (
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
            Pending Review
          </span>
        );
      case 'approved':
        return (
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            Approved
          </span>
        );
      case 'rejected':
        return (
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
            Rejected
          </span>
        );
      case 'completed':
        return (
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
            Completed
          </span>
        );
      case 'cancelled':
        return (
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 capitalize">
            {status}
          </span>
        );
    }
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              📥 Donation Requests
            </span>
            <span className="text-xs text-slate-400">Total Claims: {totalCount}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
            Donation Claims & Approvals
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Review incoming portion requests from verified NGOs for{' '}
            <strong className="text-slate-700">
              {profile?.organization_name || 'your establishment'}
            </strong>
          </p>
        </div>

        <button
          onClick={fetchRequests}
          disabled={loading}
          className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors border border-slate-200 self-start sm:self-auto flex items-center gap-1.5"
        >
          <span>↻</span>
          <span>Refresh Queue</span>
        </button>
      </div>

      {/* Success Notification */}
      {successNotice && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-sm flex items-center justify-between shadow-xs">
          <div className="flex items-center gap-2 font-medium">
            <span className="text-base font-bold">✓</span>
            <span>{successNotice}</span>
          </div>
          <button
            onClick={() => setSuccessNotice(null)}
            className="text-xs text-emerald-700 font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Error Banner */}
      {error && (
        <ErrorMessage
          message={error}
          onDismiss={() => setError(null)}
          action={
            <button onClick={fetchRequests} className="text-xs font-bold underline ml-2">
              Retry
            </button>
          }
        />
      )}

      {/* Status Filter Tabs */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-2">
          Filter by Status:
        </span>
        {REQUEST_STATUSES.map((st) => (
          <button
            key={st.value}
            onClick={() => {
              setStatusFilter(st.value);
              setPage(1);
            }}
            className={`px-3 py-1.5 rounded-xl text-xs font-bold transition-colors ${
              statusFilter === st.value
                ? 'bg-emerald-700 text-white shadow-xs'
                : 'bg-slate-100 text-slate-600 hover:bg-slate-200'
            }`}
          >
            {st.label}
          </button>
        ))}
      </div>

      {/* Main Request Directory */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200">
          <LoadingSpinner size="lg" />
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Loading donation requests...
          </p>
        </div>
      ) : requests.length === 0 ? (
        <EmptyState
          icon="📥"
          title={
            statusFilter
              ? `No ${statusFilter.replace('_', ' ')} Requests`
              : 'No Donation Requests Received Yet'
          }
          description={
            statusFilter
              ? 'Try changing your status filter to "All Requests" to view historical or completed claims.'
              : 'When verified charities claim meals from your published food listings, they will appear here for review and OTP authorization.'
          }
        />
      ) : (
        <div className="space-y-4">
          {requests.map((req) => {
            const isPending = req.status === 'pending';
            const listing = req.food_listing || {};
            const availableStock =
              req.listing_available_quantity ?? listing.available_quantity ?? 0;
            const unit = req.listing_unit || listing.unit || 'portions';
            const requestedQty = req.requested_quantity || 0;
            const hasSufficientStock = availableStock >= requestedQty;

            return (
              <div
                key={req.id}
                className="bg-white rounded-3xl border border-slate-200 p-6 shadow-xs hover:shadow-md transition-all flex flex-col md:flex-row md:items-center justify-between gap-6"
              >
                {/* Left: Request & Food Listing Context */}
                <div className="space-y-2 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="font-mono text-xs font-bold text-slate-400">
                      Claim #{req.id}
                    </span>
                    {getStatusBadge(req.status)}
                    <span className="text-xs text-slate-400">•</span>
                    <span className="text-xs text-slate-500">
                      Received {formatDisplayDate(req.created_at)}
                    </span>
                  </div>

                  <h3 className="text-lg font-black text-slate-900 tracking-tight">
                    {req.listing_title || listing.title || `Food Listing #${req.food_listing_id}`}
                  </h3>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs text-slate-600 pt-1">
                    <div>
                      <span className="text-slate-400">Requesting NGO: </span>
                      <strong className="text-slate-800">
                        {req.ngo_organization_name || 'Verified Charity'}
                      </strong>
                      {req.ngo_city && (
                        <span className="text-slate-500"> ({req.ngo_city})</span>
                      )}
                    </div>

                    <div>
                      <span className="text-slate-400">Claimed Quantity: </span>
                      <strong className="text-emerald-800 font-bold text-sm">
                        {requestedQty} {unit}
                      </strong>
                      {isPending && (
                        <span
                          className={`ml-1 text-[11px] font-semibold ${
                            hasSufficientStock ? 'text-slate-500' : 'text-rose-600 font-bold'
                          }`}
                        >
                          (In stock: {availableStock} {unit})
                        </span>
                      )}
                    </div>
                  </div>

                  {req.request_notes && (
                    <p className="text-xs text-slate-500 bg-slate-50 p-2.5 rounded-xl border border-slate-100 italic line-clamp-2">
                      "{req.request_notes}"
                    </p>
                  )}
                </div>

                {/* Right: Actions */}
                <div className="flex flex-wrap md:flex-col items-center md:items-end justify-between md:justify-center gap-2 border-t md:border-t-0 md:border-l border-slate-100 pt-3 md:pt-0 md:pl-6 min-w-[160px]">
                  <button
                    onClick={() => openDetailsModal(req)}
                    className="px-4 py-2 text-xs font-bold text-slate-700 bg-slate-100 hover:bg-slate-200 rounded-xl transition-colors w-full sm:w-auto md:w-full text-center"
                  >
                    View Details
                  </button>

                  {isPending && (
                    <div className="flex items-center gap-2 w-full">
                      <button
                        onClick={() => openApproveModal(req)}
                        disabled={!hasSufficientStock}
                        title={
                          !hasSufficientStock
                            ? 'Stock insufficient to approve requested quantity'
                            : 'Approve claim and generate OTP'
                        }
                        className="flex-1 px-3 py-2 text-xs font-bold text-white bg-emerald-700 hover:bg-emerald-800 disabled:bg-slate-300 disabled:cursor-not-allowed rounded-xl transition-all shadow-xs text-center"
                      >
                        Approve
                      </button>

                      <button
                        onClick={() => openRejectModal(req)}
                        className="flex-1 px-3 py-2 text-xs font-bold text-rose-700 hover:bg-rose-50 border border-rose-200 rounded-xl transition-colors text-center"
                      >
                        Decline
                      </button>
                    </div>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Pagination Controls */}
      {totalPages > 1 && (
        <div className="flex items-center justify-between bg-white px-6 py-4 rounded-2xl border border-slate-200 shadow-xs text-xs font-bold text-slate-600">
          <span>
            Page {page} of {totalPages} ({totalCount} total claims)
          </span>
          <div className="flex items-center gap-2">
            <button
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              disabled={page <= 1}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              ← Previous
            </button>
            <button
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
              disabled={page >= totalPages}
              className="px-3 py-1.5 rounded-lg border border-slate-200 bg-white hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed"
            >
              Next →
            </button>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 1: Request Details                                                  */}
      {/* ========================================================================= */}
      {modalType === 'details' && selectedRequest && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-xl rounded-3xl shadow-xl border border-slate-200 p-6 sm:p-8 space-y-6 my-8">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="font-mono text-xs font-bold text-slate-400">
                    Request #{selectedRequest.id}
                  </span>
                  {getStatusBadge(selectedRequest.status)}
                </div>
                <h2 className="text-xl font-black text-slate-900">
                  {selectedRequest.listing_title ||
                    selectedRequest.food_listing?.title ||
                    'Donation Request Details'}
                </h2>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {/* Claim Highlights */}
            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 bg-emerald-50/60 rounded-2xl border border-emerald-100">
                <span className="text-emerald-800/80 block mb-0.5 font-bold uppercase tracking-wider text-[10px]">
                  Claimed Amount
                </span>
                <span className="text-lg font-black text-emerald-900">
                  {selectedRequest.requested_quantity}{' '}
                  {selectedRequest.listing_unit ||
                    selectedRequest.food_listing?.unit ||
                    'portions'}
                </span>
              </div>

              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-slate-400 block mb-0.5 font-bold uppercase tracking-wider text-[10px]">
                  Stock In Listing
                </span>
                <span className="text-lg font-black text-slate-800">
                  {selectedRequest.listing_available_quantity ??
                    selectedRequest.food_listing?.available_quantity ??
                    '--'}{' '}
                  {selectedRequest.listing_unit ||
                    selectedRequest.food_listing?.unit ||
                    'portions'}
                </span>
              </div>
            </div>

            {/* NGO Information */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-2">
              <span className="font-bold text-slate-700 uppercase tracking-wider block">
                NGO Partner Information
              </span>
              <div className="flex justify-between">
                <span className="text-slate-500">Organization:</span>
                <span className="font-bold text-slate-800">
                  {selectedRequest.ngo_organization_name || 'Verified Non-Profit'}
                </span>
              </div>
              {selectedRequest.ngo_city && (
                <div className="flex justify-between">
                  <span className="text-slate-500">City / Operating Zone:</span>
                  <span className="font-semibold text-slate-800">
                    {selectedRequest.ngo_city}
                  </span>
                </div>
              )}
              {selectedRequest.request_notes && (
                <div className="pt-2 border-t border-slate-200">
                  <span className="text-slate-500 block mb-0.5 font-medium">NGO Request Note:</span>
                  <p className="text-slate-700 bg-white p-2.5 rounded-xl border border-slate-200/60 italic">
                    "{selectedRequest.request_notes}"
                  </p>
                </div>
              )}
            </div>

            {/* Timing Milestones */}
            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-2">
              <span className="font-bold text-slate-700 uppercase tracking-wider block">
                Food Listing Logistics
              </span>
              <div className="flex justify-between">
                <span className="text-slate-500">Pickup Deadline:</span>
                <span className="font-semibold text-amber-800">
                  {formatDisplayDate(
                    selectedRequest.listing_pickup_deadline ||
                      selectedRequest.food_listing?.pickup_deadline
                  )}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Expiry Time:</span>
                <span className="font-semibold text-rose-800">
                  {formatDisplayDate(
                    selectedRequest.listing_expiry_time ||
                      selectedRequest.food_listing?.expiry_time
                  )}
                </span>
              </div>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100">
              <span>Submitted: {formatDisplayDate(selectedRequest.created_at)}</span>
              <span>Updated: {formatDisplayDate(selectedRequest.updated_at)}</span>
            </div>

            {/* Modal Actions */}
            <div className="flex items-center justify-end gap-2 pt-2">
              {selectedRequest.status === 'pending' && (
                <>
                  <button
                    onClick={() => {
                      closeModal();
                      openApproveModal(selectedRequest);
                    }}
                    className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs transition-colors shadow-xs"
                  >
                    Approve Claim
                  </button>
                  <button
                    onClick={() => {
                      closeModal();
                      openRejectModal(selectedRequest);
                    }}
                    className="px-4 py-2 bg-rose-50 hover:bg-rose-100 text-rose-700 font-bold rounded-xl text-xs transition-colors border border-rose-200"
                  >
                    Decline
                  </button>
                </>
              )}
              <button
                onClick={closeModal}
                className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: Approve Request Confirmation                                     */}
      {/* ========================================================================= */}
      {modalType === 'approveConfirm' && selectedRequest && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-xl border border-emerald-200 p-6 sm:p-8 space-y-5 text-center my-8">
            <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-3xl mx-auto border border-emerald-200">
              🤝
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Approve Donation Request?
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                You are about to approve{' '}
                <strong className="text-slate-900">
                  {selectedRequest.requested_quantity}{' '}
                  {selectedRequest.listing_unit ||
                    selectedRequest.food_listing?.unit ||
                    'portions'}
                </strong>{' '}
                for{' '}
                <strong className="text-slate-900">
                  {selectedRequest.ngo_organization_name || 'the NGO'}
                </strong>
                .
              </p>
            </div>

            <div className="p-3.5 bg-amber-50 rounded-2xl border border-amber-200 text-xs text-amber-900 text-left space-y-1.5">
              <p className="font-bold flex items-center gap-1.5 text-amber-800">
                <span>🔐</span>
                <span>Automatic OTP Handover Protection:</span>
              </p>
              <p className="text-[11px] leading-relaxed">
                Approving this request will immediately deduct portions from your active listing stock
                and generate a unique 6-digit collection OTP valid for 30 minutes. You must share
                this OTP with the NGO representative during physical handover.
              </p>
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs text-left">
                {actionError}
              </div>
            )}

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={actionLoading}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmApprove}
                disabled={actionLoading}
                className="flex-1 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {actionLoading ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Approving...</span>
                  </>
                ) : (
                  'Yes, Approve & Generate OTP'
                )}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: Plaintext OTP Display (Shown Only Once)                           */}
      {/* ========================================================================= */}
      {modalType === 'otpDisplay' && otpInfo && (
        <div className="fixed inset-0 z-50 bg-slate-900/60 backdrop-blur-sm flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border-2 border-emerald-500 p-6 sm:p-8 space-y-6 text-center my-8 animate-in fade-in zoom-in-95">
            <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-3xl mx-auto border border-emerald-200">
              🔑
            </div>

            <div className="space-y-1">
              <span className="text-xs font-bold uppercase tracking-widest text-emerald-800 bg-emerald-50 px-3 py-1 rounded-full border border-emerald-200">
                Handover Verification Key
              </span>
              <h2 className="text-2xl font-black text-slate-900 tracking-tight mt-2">
                Pickup OTP Generated
              </h2>
              <p className="text-xs text-slate-500">
                Approved for{' '}
                <strong className="text-slate-800">
                  {otpInfo.request?.ngo_organization_name || 'NGO Partner'}
                </strong>
              </p>
            </div>

            {/* Prominent OTP Display Box */}
            <div className="bg-slate-900 text-white rounded-3xl p-6 space-y-3 shadow-inner">
              <span className="text-[10px] uppercase font-bold tracking-widest text-emerald-400 block">
                Verification One-Time Password
              </span>

              <div className="flex items-center justify-center gap-3">
                <span className="font-mono text-4xl sm:text-5xl font-black tracking-[0.25em] text-emerald-300 select-all">
                  {otpInfo.otp}
                </span>
              </div>

              <div className="pt-2">
                <button
                  type="button"
                  onClick={handleCopyOtp}
                  className="px-4 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-bold text-slate-200 hover:text-white transition-colors border border-slate-700 inline-flex items-center gap-1.5"
                >
                  <span>{copiedOtp ? '✓ Copied to Clipboard!' : '📋 Copy Code'}</span>
                </button>
              </div>

              {otpInfo.expiresAt && (
                <p className="text-[11px] text-amber-300 font-medium pt-1">
                  ⏰ Valid until: {formatDisplayDate(otpInfo.expiresAt)} (30 minutes)
                </p>
              )}
            </div>

            {/* Security Caution Notice */}
            <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-left text-xs space-y-2 text-amber-950">
              <p className="font-bold flex items-center gap-1.5 text-amber-900">
                <span>⚠️</span>
                <span>Crucial Security Notice — Displayed Only Once:</span>
              </p>
              <ul className="text-[11px] space-y-1 list-disc list-inside text-amber-900/90 leading-relaxed">
                <li>
                  This OTP is <strong>never stored</strong> in your browser storage, profile, or
                  notifications.
                </li>
                <li>
                  Once you close this dialog, the plaintext OTP <strong>cannot be viewed again</strong>{' '}
                  for cryptographic security.
                </li>
                <li>
                  Provide this code in person or over secure phone to the NGO collector when they arrive
                  to verify and confirm collection.
                </li>
              </ul>
            </div>

            <div className="pt-2">
              <button
                type="button"
                onClick={closeModal}
                className="w-full py-3.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-all shadow-xs"
              >
                I Have Noted the OTP — Close Window
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 4: Reject Request Confirmation                                      */}
      {/* ========================================================================= */}
      {modalType === 'rejectConfirm' && selectedRequest && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-xl border border-rose-200 p-6 sm:p-8 space-y-5 text-center my-8">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-3xl mx-auto border border-rose-200">
              ✕
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Decline Donation Claim?
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to decline the claim from{' '}
                <strong className="text-slate-900">
                  {selectedRequest.ngo_organization_name || 'the NGO'}
                </strong>{' '}
                for{' '}
                <strong className="text-slate-900">
                  {selectedRequest.requested_quantity}{' '}
                  {selectedRequest.listing_unit ||
                    selectedRequest.food_listing?.unit ||
                    'portions'}
                </strong>
                ?
              </p>
            </div>

            <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-200 text-xs text-slate-600 text-left">
              <strong>Notice:</strong> Declining this request will free the portions so other charities
              can request them. The NGO will be automatically notified.
            </div>

            {actionError && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs text-left">
                {actionError}
              </div>
            )}

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={actionLoading}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleConfirmReject}
                disabled={actionLoading}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {actionLoading ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Declining...</span>
                  </>
                ) : (
                  'Yes, Decline Claim'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DonorRequestsPage;
