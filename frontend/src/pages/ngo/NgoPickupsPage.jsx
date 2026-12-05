import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import ngoService, { PICKUP_STATUSES } from '../../services/ngoService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

// Format ISO date into localized human-readable string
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

// Helper for status badge styling
const getStatusConfig = (status) => {
  switch (status?.toLowerCase()) {
    case 'scheduled':
      return {
        label: 'Scheduled',
        className: 'bg-amber-50 text-amber-800 border-amber-200 ring-amber-500/20',
        dotClass: 'bg-amber-500 animate-pulse',
      };
    case 'completed':
      return {
        label: 'Completed',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200 ring-emerald-500/20',
        dotClass: 'bg-emerald-500',
      };
    case 'failed':
      return {
        label: 'Failed',
        className: 'bg-rose-50 text-rose-800 border-rose-200 ring-rose-500/20',
        dotClass: 'bg-rose-500',
      };
    case 'expired':
      return {
        label: 'Expired',
        className: 'bg-slate-100 text-slate-700 border-slate-200 ring-slate-500/20',
        dotClass: 'bg-slate-400',
      };
    default:
      return {
        label: status || 'Unknown',
        className: 'bg-slate-50 text-slate-700 border-slate-200',
        dotClass: 'bg-slate-400',
      };
  }
};

export const NgoPickupsPage = () => {
  const { profile } = useAuth();

  // Pickups Directory State
  const [pickups, setPickups] = useState([]);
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
  // modalType: null | 'details' | 'confirm'
  const [modalType, setModalType] = useState(null);
  const [selectedPickup, setSelectedPickup] = useState(null);

  // Transient Confirmation State (OTP is strictly memory-only)
  const [otpValue, setOtpValue] = useState('');
  const [ngoNotes, setNgoNotes] = useState('');
  const [confirmLoading, setConfirmLoading] = useState(false);
  const [confirmError, setConfirmError] = useState(null);

  // Fetch pickups from GET /api/ngo/pickups
  const fetchPickups = useCallback(async () => {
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

      const res = await ngoService.getPickups(params);
      setPickups(res.pickups || []);
      setTotalPages(res.pagination?.total_pages || 1);
      setTotalCount(res.pagination?.total_items || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load collection pickups. Please check your network and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, perPage, statusFilter]);

  useEffect(() => {
    fetchPickups();
  }, [fetchPickups]);

  // Open Details Modal
  const openDetailsModal = async (pickup) => {
    setSelectedPickup(pickup);
    setModalType('details');

    try {
      const res = await ngoService.getPickupDetails(pickup.id);
      if (res?.pickup) {
        setSelectedPickup(res.pickup);
      }
    } catch {
      // Gracefully maintain already-loaded card data
    }
  };

  // Open OTP Confirmation Modal
  const openConfirmModal = (pickup) => {
    setSelectedPickup(pickup);
    setOtpValue('');
    setNgoNotes('');
    setConfirmError(null);
    setModalType('confirm');
  };

  // Close any active modal and immediately wipe OTP from memory
  const closeModal = () => {
    setModalType(null);
    setSelectedPickup(null);
    setOtpValue('');
    setNgoNotes('');
    setConfirmError(null);
  };

  // Submit OTP Collection Confirmation
  const handleConfirmSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPickup || confirmLoading) return;

    const trimmedOtp = otpValue.trim();

    // Validate exactly 6 digits
    if (!/^\d{6}$/.test(trimmedOtp)) {
      setConfirmError('Please enter a valid 6-digit verification OTP provided by the donor.');
      return;
    }

    setConfirmLoading(true);
    setConfirmError(null);

    try {
      const res = await ngoService.confirmPickup(selectedPickup.id, {
        otp: trimmedOtp,
        ngo_notes: ngoNotes,
      });

      const updatedPickup = res.pickup;
      setSuccessNotice(
        res.message || 'Pickup confirmed successfully! Handover is complete.'
      );

      // Optimistically update local pickup state
      setPickups((prev) =>
        prev.map((p) =>
          p.id === selectedPickup.id
            ? { ...p, status: 'completed', actual_pickup_time: new Date().toISOString() }
            : p
        )
      );

      // Close modal and wipe OTP memory immediately
      closeModal();

      // Refresh list to synchronize pagination and server milestones
      fetchPickups();
    } catch (err) {
      setConfirmError(
        err.response?.data?.message ||
          'Failed to confirm pickup. Please verify the 6-digit code with the donor and retry.'
      );
    } finally {
      setConfirmLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Pickups & Collection
            </h1>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-purple-50 text-purple-800 border border-purple-200 shadow-2xs">
              {totalCount} Total
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            View approved pickup appointments, access exact collection addresses, and verify handover by entering the donor's OTP upon arrival.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/ngo/requests"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            <span>📋</span> My Requests
          </Link>

          <button
            onClick={fetchPickups}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            title="Refresh pickups"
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
          {PICKUP_STATUSES.map((status) => {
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

      {/* 3. Pickups Directory Feed */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200/80">
          <LoadingSpinner size="lg" color="emerald" />
          <p className="text-sm font-medium text-slate-500">Loading collection pickups...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <ErrorMessage message={error} retry={fetchPickups} />
        </div>
      ) : pickups.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center shadow-xs">
          <EmptyState
            title={statusFilter ? `No ${statusFilter} pickups found` : 'No pickup records yet'}
            description={
              statusFilter
                ? `There are no pickups matching "${statusFilter}". Try choosing another status filter.`
                : 'When donors approve your food claim requests, collection pickup records will automatically appear here with exact pickup addresses.'
            }
            icon={
              <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center text-3xl">
                🚚
              </div>
            }
          />
          <div className="mt-4 flex items-center justify-center gap-3">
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
          {pickups.map((pickup) => {
            const statusConfig = getStatusConfig(pickup.status);
            const req = pickup.donation_request;
            const listing = pickup.food_listing;
            const isScheduled = pickup.status === 'scheduled';
            const unit = listing?.unit || 'units';

            return (
              <div
                key={pickup.id}
                className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left Column: Food Listing, Donor & Address Overview */}
                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                        Pickup #{pickup.id}
                      </span>
                      {listing?.category && (
                        <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-purple-50 text-purple-800 capitalize">
                          {listing.category}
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
                      {listing?.title || 'Food Donation Handover'}
                    </h3>

                    {/* Metadata Grid */}
                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1 text-sm text-slate-600">
                      <div>
                        <span className="text-xs text-slate-400 block font-medium">Donor Establishment</span>
                        <span className="font-semibold text-slate-800">
                          {pickup.donor_organization_name || 'Verified Food Donor'}
                        </span>
                        {pickup.donor_city && (
                          <span className="text-xs text-slate-500 block">📍 {pickup.donor_city}</span>
                        )}
                      </div>

                      <div>
                        <span className="text-xs text-slate-400 block font-medium">Approved Portion</span>
                        <span className="font-bold text-emerald-700">
                          {req?.requested_quantity ?? 0} {unit}
                        </span>
                        {listing?.available_quantity !== undefined && (
                          <span className="text-xs text-slate-400 block">
                            of {listing.total_quantity} {unit} total
                          </span>
                        )}
                      </div>

                      <div>
                        <span className="text-xs text-slate-400 block font-medium">
                          Agreed Pickup Time
                        </span>
                        {pickup.scheduled_pickup_time ? (
                          <span className="font-bold text-slate-900">
                            🗓️ {formatDisplayDate(pickup.scheduled_pickup_time)}
                          </span>
                        ) : (
                          <span className="text-xs italic text-amber-600 font-medium">
                            ⏳ Waiting for donor to schedule
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Collection Address Box (Exposed authorized address) */}
                    {listing?.pickup_address && (
                      <div className="p-3 rounded-2xl bg-slate-50 border border-slate-100 text-xs flex items-start gap-2">
                        <span className="text-base text-rose-500 shrink-0">📍</span>
                        <div>
                          <strong className="text-slate-800 font-bold block">Collection Address:</strong>
                          <span className="text-slate-700 whitespace-pre-line font-medium">
                            {listing.pickup_address}
                          </span>
                        </div>
                      </div>
                    )}

                    {/* Milestones & Notes */}
                    <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500 border-t border-slate-100">
                      {listing?.pickup_deadline && (
                        <span>
                          <strong className="text-slate-600">Pickup Deadline:</strong>{' '}
                          {formatDisplayDate(listing.pickup_deadline)}
                        </span>
                      )}
                      {pickup.otp_expires_at && (
                        <span>
                          <strong className="text-slate-600">OTP Valid Until:</strong>{' '}
                          {formatDisplayDate(pickup.otp_expires_at)}
                        </span>
                      )}
                      {pickup.actual_pickup_time && (
                        <span className="text-emerald-700 font-medium">
                          <strong>Collected:</strong> {formatDisplayDate(pickup.actual_pickup_time)}
                        </span>
                      )}
                      {pickup.donor_notes && (
                        <span className="italic truncate max-w-md">
                          <strong>Donor Note:</strong> "{pickup.donor_notes}"
                        </span>
                      )}
                    </div>
                  </div>

                  {/* Right Column: Actions */}
                  <div className="flex flex-row lg:flex-col items-center justify-end gap-2.5 shrink-0 pt-2 lg:pt-0 border-t lg:border-t-0 border-slate-100">
                    <button
                      onClick={() => openDetailsModal(pickup)}
                      className="flex-1 lg:flex-initial w-full px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-slate-50 text-slate-700 hover:bg-slate-100 transition-colors border border-slate-200"
                    >
                      View Details
                    </button>

                    {isScheduled && (
                      <button
                        onClick={() => openConfirmModal(pickup)}
                        className="flex-1 lg:flex-initial w-full px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 transition-colors shadow-xs flex items-center justify-center gap-1.5"
                      >
                        <span>🔑</span> Confirm Collection
                      </button>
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
                <span className="font-bold text-slate-800">{totalPages}</span> ({totalCount} total pickups)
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
      {/* MODAL 1: PICKUP DETAILS VIEW                             */}
      {/* ======================================================== */}
      {modalType === 'details' && selectedPickup && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            {/* Modal Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <div className="flex items-center gap-2">
                  <h2 className="text-xl font-black text-slate-900">Pickup Record #{selectedPickup.id}</h2>
                  {(() => {
                    const statusConfig = getStatusConfig(selectedPickup.status);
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
                  Linked to Donation Claim Request #{selectedPickup.request_id}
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
              {/* Collection Address Highlight */}
              {selectedPickup.food_listing?.pickup_address && (
                <div className="p-4 rounded-2xl bg-slate-900 text-white space-y-1.5">
                  <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-amber-400">
                    <span>📍</span> Verified Collection Point
                  </div>
                  <div className="text-sm font-semibold text-slate-100 whitespace-pre-line leading-relaxed">
                    {selectedPickup.food_listing.pickup_address}
                  </div>
                  <p className="text-[11px] text-slate-400 pt-1">
                    Please arrive with proper transport containers according to the food handling instructions.
                  </p>
                </div>
              )}

              {/* Food Listing Overview */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                    Food Listing Information
                  </h4>
                  {selectedPickup.food_listing?.category && (
                    <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-purple-100 text-purple-800 capitalize">
                      {selectedPickup.food_listing.category}
                    </span>
                  )}
                </div>
                <div className="text-base font-bold text-slate-900">
                  {selectedPickup.food_listing?.title}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 pt-1">
                  <div>
                    <span className="text-slate-400 block font-medium">Donor Establishment</span>
                    <span className="font-semibold text-slate-800">
                      {selectedPickup.donor_organization_name || 'Verified Food Donor'}
                    </span>
                    {selectedPickup.donor_city && (
                      <span className="text-xs text-slate-500 block">📍 {selectedPickup.donor_city}</span>
                    )}
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Approved Portion</span>
                    <span className="font-bold text-emerald-700 text-sm">
                      {selectedPickup.donation_request?.requested_quantity}{' '}
                      {selectedPickup.food_listing?.unit}
                    </span>
                  </div>
                </div>

                {selectedPickup.food_listing?.storage_handling_instructions && (
                  <div className="text-xs text-slate-600 pt-2 border-t border-slate-200/60">
                    <span className="text-slate-400 block font-medium">Handling Instructions</span>
                    <p className="mt-0.5 text-slate-700">
                      {selectedPickup.food_listing.storage_handling_instructions}
                    </p>
                  </div>
                )}
              </div>

              {/* Timelines and Handover Milestones */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                  Collection Timelines
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block">Agreed Pickup Time</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {formatDisplayDate(selectedPickup.scheduled_pickup_time)}
                    </span>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block">Actual Handover Time</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {formatDisplayDate(selectedPickup.actual_pickup_time)}
                    </span>
                  </div>

                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block">Listing Pickup Deadline</span>
                    <span className="font-semibold text-slate-700">
                      {formatDisplayDate(selectedPickup.food_listing?.pickup_deadline)}
                    </span>
                  </div>

                  {selectedPickup.otp_expires_at && (
                    <div className="p-3 bg-white rounded-xl border border-slate-200">
                      <span className="text-slate-400 block">OTP Valid Until</span>
                      <span className="font-semibold text-slate-700">
                        {formatDisplayDate(selectedPickup.otp_expires_at)}
                      </span>
                    </div>
                  )}
                </div>
              </div>

              {/* Notes Section */}
              {(selectedPickup.donor_notes || selectedPickup.ngo_notes) && (
                <div className="space-y-3 pt-2">
                  <h4 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                    Handover Notes
                  </h4>
                  {selectedPickup.donor_notes && (
                    <div className="p-3 rounded-xl bg-amber-50/60 border border-amber-200/60 text-xs">
                      <strong className="text-amber-900 block mb-0.5">Donor Instructions:</strong>
                      <span className="text-amber-800">{selectedPickup.donor_notes}</span>
                    </div>
                  )}
                  {selectedPickup.ngo_notes && (
                    <div className="p-3 rounded-xl bg-blue-50/60 border border-blue-200/60 text-xs">
                      <strong className="text-blue-900 block mb-0.5">NGO Notes:</strong>
                      <span className="text-blue-800">{selectedPickup.ngo_notes}</span>
                    </div>
                  )}
                </div>
              )}

              {/* OTP Security Notice */}
              <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200 text-amber-900 text-xs space-y-1">
                <div className="flex items-center gap-2 font-bold text-amber-950">
                  <span>🔑</span> Handover OTP Verification Required
                </div>
                <p className="text-amber-800 leading-relaxed">
                  Upon arrival at the collection location, request the 6-digit OTP from the donor. Submitting this code confirms that you have inspected and received the food donation.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              {selectedPickup.status === 'scheduled' ? (
                <button
                  onClick={() => {
                    const p = selectedPickup;
                    closeModal();
                    openConfirmModal(p);
                  }}
                  className="px-5 py-2 rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 text-xs sm:text-sm font-bold shadow-xs transition-colors flex items-center gap-1.5"
                >
                  <span>🔑</span> Confirm Collection (Enter OTP)
                </button>
              ) : (
                <div />
              )}

              <button
                onClick={closeModal}
                className="px-5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: OTP COLLECTION CONFIRMATION (PATCH /confirm)    */}
      {/* ======================================================== */}
      {modalType === 'confirm' && selectedPickup && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-slate-900">Confirm Food Collection</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Verify handover for Pickup #{selectedPickup.id}
                </p>
              </div>
              <button
                onClick={closeModal}
                disabled={confirmLoading}
                className="text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-slate-100 transition-colors disabled:opacity-40"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Form */}
            <form onSubmit={handleConfirmSubmit}>
              <div className="p-6 space-y-4">
                {/* Summary Context Box */}
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5">
                  <div className="font-bold text-slate-900 text-sm">
                    {selectedPickup.food_listing?.title}
                  </div>
                  <div className="text-slate-600 flex items-center justify-between">
                    <span>Donor: <strong>{selectedPickup.donor_organization_name || 'Food Donor'}</strong></span>
                    <span className="font-bold text-emerald-700">
                      {selectedPickup.donation_request?.requested_quantity} {selectedPickup.food_listing?.unit}
                    </span>
                  </div>
                  {selectedPickup.otp_expires_at && (
                    <div className="pt-1 border-t border-slate-200/60 text-slate-500">
                      OTP Valid Until: <strong className="text-slate-700">{formatDisplayDate(selectedPickup.otp_expires_at)}</strong>
                    </div>
                  )}
                </div>

                {/* Error Banner */}
                {confirmError && (
                  <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold leading-relaxed">
                    {confirmError}
                  </div>
                )}

                {/* OTP Input Field */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5 text-center">
                    Enter 6-Digit Handover OTP <span className="text-rose-500">*</span>
                  </label>
                  <p className="text-[11px] text-slate-400 text-center mb-2.5">
                    Provided in person by the donor upon handing over the food donation.
                  </p>

                  <input
                    type="text"
                    inputMode="numeric"
                    autoComplete="one-time-code"
                    pattern="[0-9]*"
                    maxLength={6}
                    value={otpValue}
                    onChange={(e) => {
                      const val = e.target.value.replace(/\D/g, '').slice(0, 6);
                      setOtpValue(val);
                    }}
                    placeholder="••••••"
                    required
                    autoFocus
                    className="w-full py-3.5 px-4 rounded-2xl border-2 border-slate-200 text-center font-mono font-black text-2xl tracking-[0.3em] text-slate-900 placeholder-slate-300 focus:outline-hidden focus:border-emerald-500 focus:ring-4 focus:ring-emerald-500/10 transition-all"
                  />
                  <p className="text-[11px] text-slate-400 text-center mt-1.5">
                    {otpValue.length}/6 digits entered
                  </p>
                </div>

                {/* NGO Notes (Optional) */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Collection Notes <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={2}
                    maxLength={1000}
                    value={ngoNotes}
                    onChange={(e) => setNgoNotes(e.target.value)}
                    placeholder="e.g. Received in clean insulated packaging. Food temperature verified."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1 flex justify-between">
                    <span>Will be recorded in the completed pickup log.</span>
                    <span>{ngoNotes.length}/1000</span>
                  </p>
                </div>

                {/* Security Guarantee */}
                <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-center gap-2">
                  <span>🔒</span>
                  <span>
                    The OTP is transmitted securely to the backend for verification and is never stored in browser storage.
                  </span>
                </div>
              </div>

              {/* Modal Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={confirmLoading}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={confirmLoading || otpValue.length !== 6}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold rounded-xl bg-emerald-600 text-white hover:bg-emerald-700 disabled:opacity-40 transition-colors shadow-xs"
                >
                  {confirmLoading ? (
                    <>
                      <LoadingSpinner size="sm" color="white" />
                      <span>Verifying OTP...</span>
                    </>
                  ) : (
                    'Verify & Complete Pickup'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
};

export default NgoPickupsPage;
