import React, { useState, useEffect, useCallback, useMemo } from 'react';
import useAuth from '../../hooks/useAuth';
import donorPickupService, { PICKUP_STATUSES } from '../../services/donorPickupService';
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

// Convert Date or ISO string to YYYY-MM-DDTHH:mm for datetime-local inputs
const toDatetimeLocalValue = (dateObjOrIso) => {
  if (!dateObjOrIso) return '';
  const d = typeof dateObjOrIso === 'string' ? new Date(dateObjOrIso) : dateObjOrIso;
  if (isNaN(d.getTime())) return '';
  const year = d.getFullYear();
  const month = String(d.getMonth() + 1).padStart(2, '0');
  const day = String(d.getDate()).padStart(2, '0');
  const hours = String(d.getHours()).padStart(2, '0');
  const minutes = String(d.getMinutes()).padStart(2, '0');
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

// Helper for status badge styling
const getStatusBadge = (status) => {
  switch (status?.toLowerCase()) {
    case 'scheduled':
      return {
        label: 'Scheduled',
        className: 'bg-amber-50 text-amber-700 border-amber-200 ring-amber-500/20',
        dotClass: 'bg-amber-500 animate-pulse',
      };
    case 'completed':
      return {
        label: 'Completed',
        className: 'bg-emerald-50 text-emerald-700 border-emerald-200 ring-emerald-500/20',
        dotClass: 'bg-emerald-500',
      };
    case 'failed':
      return {
        label: 'Failed',
        className: 'bg-rose-50 text-rose-700 border-rose-200 ring-rose-500/20',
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
        className: 'bg-slate-50 text-slate-600 border-slate-200',
        dotClass: 'bg-slate-400',
      };
  }
};

export const DonorPickupsPage = () => {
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
  // modalType: null | 'details' | 'schedule' | 'fail'
  const [modalType, setModalType] = useState(null);
  const [selectedPickup, setSelectedPickup] = useState(null);
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState(null);

  // Form State for Schedule modal
  const [scheduleDateTime, setScheduleDateTime] = useState('');
  const [scheduleNotes, setScheduleNotes] = useState('');

  // Form State for Fail modal
  const [failNotes, setFailNotes] = useState('');

  // Fetch pickups from GET /api/donor/pickups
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

      const res = await donorPickupService.getPickups(params);
      setPickups(res.pickups || []);
      setTotalPages(res.pagination?.total_pages || 1);
      setTotalCount(res.pagination?.total_items || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load pickup records. Please check your connection and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, perPage, statusFilter]);

  useEffect(() => {
    fetchPickups();
  }, [fetchPickups]);

  // Open Details Modal
  const openDetailsModal = (pickup) => {
    setSelectedPickup(pickup);
    setActionError(null);
    setModalType('details');
  };

  // Open Schedule Modal
  const openScheduleModal = (pickup) => {
    setSelectedPickup(pickup);
    setActionError(null);
    // Initialize scheduled time if already set, or default to future time (e.g. 1 hour from now)
    if (pickup.scheduled_pickup_time) {
      setScheduleDateTime(toDatetimeLocalValue(pickup.scheduled_pickup_time));
    } else {
      const defaultTime = new Date(Date.now() + 60 * 60 * 1000);
      setScheduleDateTime(toDatetimeLocalValue(defaultTime));
    }
    setScheduleNotes(pickup.donor_notes || '');
    setModalType('schedule');
  };

  // Open Fail Modal
  const openFailModal = (pickup) => {
    setSelectedPickup(pickup);
    setActionError(null);
    setFailNotes('');
    setModalType('fail');
  };

  // Close any modal
  const closeModal = () => {
    setModalType(null);
    setSelectedPickup(null);
    setActionError(null);
    setScheduleDateTime('');
    setScheduleNotes('');
    setFailNotes('');
  };

  // Handle Schedule submission
  const handleScheduleSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPickup || actionLoading) return;

    if (!scheduleDateTime) {
      setActionError('Please select a scheduled pickup date and time.');
      return;
    }

    const scheduledDate = new Date(scheduleDateTime);
    const now = new Date();

    if (scheduledDate <= now) {
      setActionError('Scheduled pickup time must be in the future.');
      return;
    }

    const listing = selectedPickup.food_listing;
    if (listing?.pickup_deadline) {
      const deadline = new Date(listing.pickup_deadline);
      if (scheduledDate > deadline) {
        setActionError(
          `Scheduled pickup time cannot be after the listing's pickup deadline (${formatDisplayDate(
            listing.pickup_deadline
          )}).`
        );
        return;
      }
    }

    if (listing?.expiry_time) {
      const expiry = new Date(listing.expiry_time);
      if (scheduledDate > expiry) {
        setActionError(
          `Scheduled pickup time cannot be after the listing's expiry time (${formatDisplayDate(
            listing.expiry_time
          )}).`
        );
        return;
      }
    }

    setActionLoading(true);
    setActionError(null);

    try {
      // Send standard ISO 8601 UTC string
      const isoPayload = scheduledDate.toISOString();
      const res = await donorPickupService.schedulePickup(selectedPickup.id, {
        scheduled_pickup_time: isoPayload,
        donor_notes: scheduleNotes,
      });

      setSuccessNotice(res.message || 'Pickup schedule updated successfully.');
      closeModal();
      fetchPickups();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          'Failed to schedule pickup time. Please check your inputs.'
      );
    } finally {
      setActionLoading(false);
    }
  };

  // Handle Report Failure submission
  const handleFailSubmit = async (e) => {
    e.preventDefault();
    if (!selectedPickup || actionLoading) return;

    setActionLoading(true);
    setActionError(null);

    try {
      const res = await donorPickupService.failPickup(selectedPickup.id, failNotes);
      setSuccessNotice(res.message || 'Pickup marked as failed.');
      closeModal();
      fetchPickups();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          'Failed to mark pickup as failed. Please try again.'
      );
    } finally {
      setActionLoading(false);
    }
  };

  // Calculations for schedule input min/max attributes
  const scheduleMinDate = useMemo(() => {
    // Current local time
    return toDatetimeLocalValue(new Date());
  }, []);

  const scheduleMaxDate = useMemo(() => {
    if (!selectedPickup?.food_listing) return '';
    const { pickup_deadline, expiry_time } = selectedPickup.food_listing;
    let maxTimestamp = Infinity;

    if (pickup_deadline) {
      const d = new Date(pickup_deadline).getTime();
      if (!isNaN(d)) maxTimestamp = Math.min(maxTimestamp, d);
    }
    if (expiry_time) {
      const e = new Date(expiry_time).getTime();
      if (!isNaN(e)) maxTimestamp = Math.min(maxTimestamp, e);
    }

    if (maxTimestamp !== Infinity) {
      return toDatetimeLocalValue(new Date(maxTimestamp));
    }
    return '';
  }, [selectedPickup]);

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Top Banner Header */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Pickup & Handover Coordination
            </h1>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-700 border border-emerald-200">
              {totalCount} Total
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Coordinate collection windows with recipient NGOs, record handover schedules, and manage pickup completions.
          </p>
        </div>

        <button
          onClick={fetchPickups}
          disabled={loading}
          className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors focus:ring-2 focus:ring-emerald-500/20 disabled:opacity-50"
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

      {/* Success Notification Alert */}
      {successNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start justify-between gap-3 shadow-xs">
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

      {/* Filter Tabs & Status Bar */}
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

      {/* Main Content: Pickups List or Feedback */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200/80">
          <LoadingSpinner size="lg" color="emerald" />
          <p className="text-sm font-medium text-slate-500">Loading pickup coordination records...</p>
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
                ? `There are no pickups matching the filter "${statusFilter}". Try selecting a different status.`
                : 'When you approve incoming donation requests, pickup coordination records will automatically appear here.'
            }
            icon={
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 text-amber-600 flex items-center justify-center text-3xl">
                🚚
              </div>
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {pickups.map((pickup) => {
            const statusConfig = getStatusBadge(pickup.status);
            const req = pickup.donation_request;
            const listing = pickup.food_listing;
            const isScheduled = pickup.status === 'scheduled';

            return (
              <div
                key={pickup.id}
                className="bg-white rounded-3xl border border-slate-200/80 p-5 sm:p-6 shadow-xs hover:shadow-md transition-shadow"
              >
                <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                  {/* Left Column: Food Listing & NGO Info */}
                  <div className="space-y-3 flex-1 min-w-0">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono font-bold px-2.5 py-1 rounded-lg bg-slate-100 text-slate-700">
                        Pickup #{pickup.id}
                      </span>
                      <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-emerald-50 text-emerald-800 capitalize">
                        {listing?.category || 'General'}
                      </span>
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ring-1 ${statusConfig.className}`}
                      >
                        <span className={`w-1.5 h-1.5 rounded-full ${statusConfig.dotClass}`} />
                        {statusConfig.label}
                      </span>
                    </div>

                    <h3 className="text-lg sm:text-xl font-bold text-slate-900 truncate">
                      {listing?.title || 'Food Donation Listing'}
                    </h3>

                    <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-3 pt-1 text-sm text-slate-600">
                      <div>
                        <span className="text-xs text-slate-400 block font-medium">Collecting NGO</span>
                        <span className="font-semibold text-slate-800">
                          {pickup.ngo_organization_name || 'Verified NGO'}
                        </span>
                        {pickup.ngo_city && (
                          <span className="text-xs text-slate-500 block">📍 {pickup.ngo_city}</span>
                        )}
                      </div>

                      <div>
                        <span className="text-xs text-slate-400 block font-medium">Portion Quantity</span>
                        <span className="font-bold text-emerald-700">
                          {req?.requested_quantity ?? 0} {listing?.unit || 'units'}
                        </span>
                        <span className="text-xs text-slate-400 block">
                          of {listing?.total_quantity ?? 0} {listing?.unit || ''} total
                        </span>
                      </div>

                      <div>
                        <span className="text-xs text-slate-400 block font-medium">
                          Scheduled Pickup Time
                        </span>
                        {pickup.scheduled_pickup_time ? (
                          <span className="font-semibold text-slate-800">
                            🗓️ {formatDisplayDate(pickup.scheduled_pickup_time)}
                          </span>
                        ) : (
                          <span className="text-xs italic text-amber-600 font-medium">
                            ⚠️ Not scheduled yet
                          </span>
                        )}
                      </div>
                    </div>

                    {/* Additional Timestamps / Notes Preview */}
                    <div className="pt-2 flex flex-wrap items-center gap-x-6 gap-y-1 text-xs text-slate-500 border-t border-slate-100">
                      {listing?.pickup_deadline && (
                        <span>
                          <strong className="text-slate-600">Pickup Deadline:</strong>{' '}
                          {formatDisplayDate(listing.pickup_deadline)}
                        </span>
                      )}
                      {listing?.expiry_time && (
                        <span>
                          <strong className="text-slate-600">Listing Expiry:</strong>{' '}
                          {formatDisplayDate(listing.expiry_time)}
                        </span>
                      )}
                      {pickup.actual_pickup_time && (
                        <span className="text-emerald-700 font-medium">
                          <strong>Handover Completed:</strong>{' '}
                          {formatDisplayDate(pickup.actual_pickup_time)}
                        </span>
                      )}
                      {pickup.donor_notes && (
                        <span className="italic truncate max-w-md">
                          <strong>Donor Note:</strong> {pickup.donor_notes}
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
                      <>
                        <button
                          onClick={() => openScheduleModal(pickup)}
                          className="flex-1 lg:flex-initial w-full px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-amber-500 text-slate-900 hover:bg-amber-400 transition-colors shadow-xs"
                        >
                          {pickup.scheduled_pickup_time ? 'Reschedule' : 'Set Pickup Time'}
                        </button>

                        <button
                          onClick={() => openFailModal(pickup)}
                          className="flex-1 lg:flex-initial w-full px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-rose-50 text-rose-700 hover:bg-rose-100 transition-colors border border-rose-200"
                        >
                          Report Failed
                        </button>
                      </>
                    )}
                  </div>
                </div>
              </div>
            );
          })}

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-4">
              <span className="text-xs sm:text-sm text-slate-500 font-medium">
                Page <span className="font-bold text-slate-800">{page}</span> of{' '}
                <span className="font-bold text-slate-800">{totalPages}</span> ({totalCount} pickups)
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
                    const statusConfig = getStatusBadge(selectedPickup.status);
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
                  Associated with Donation Request #{selectedPickup.request_id}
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
              {/* Food Listing Overview */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-3">
                <div className="flex items-center justify-between">
                  <h4 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                    Food Listing Information
                  </h4>
                  <span className="text-xs font-bold px-2 py-0.5 rounded-md bg-emerald-100 text-emerald-800">
                    {selectedPickup.food_listing?.category}
                  </span>
                </div>
                <div className="text-base font-bold text-slate-900">
                  {selectedPickup.food_listing?.title}
                </div>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs text-slate-600 pt-1">
                  <div>
                    <span className="text-slate-400 block font-medium">Pickup Address</span>
                    <span className="font-semibold text-slate-800 whitespace-pre-line">
                      {selectedPickup.food_listing?.pickup_address || 'Address on file'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Portion Claimed</span>
                    <span className="font-bold text-emerald-700 text-sm">
                      {selectedPickup.donation_request?.requested_quantity}{' '}
                      {selectedPickup.food_listing?.unit}
                    </span>
                  </div>
                </div>

                {selectedPickup.food_listing?.storage_handling_instructions && (
                  <div className="text-xs text-slate-600 pt-2 border-t border-slate-200/60">
                    <span className="text-slate-400 block font-medium">Storage & Handling</span>
                    <p className="mt-0.5 text-slate-700">
                      {selectedPickup.food_listing.storage_handling_instructions}
                    </p>
                  </div>
                )}
              </div>

              {/* Recipient NGO Details */}
              <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 space-y-2">
                <h4 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                  Recipient NGO Partner
                </h4>
                <div className="text-sm font-bold text-slate-900">
                  {selectedPickup.ngo_organization_name || 'Verified NGO'}
                </div>
                {selectedPickup.ngo_city && (
                  <p className="text-xs text-slate-500">📍 Location: {selectedPickup.ngo_city}</p>
                )}
                {selectedPickup.donation_request?.request_notes && (
                  <div className="pt-2 text-xs text-slate-600 border-t border-slate-200/60">
                    <span className="text-slate-400 block font-medium">NGO Request Note</span>
                    <p className="mt-0.5 italic text-slate-700">
                      "{selectedPickup.donation_request.request_notes}"
                    </p>
                  </div>
                )}
              </div>

              {/* Timelines and Handover Milestones */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold tracking-wider text-slate-400 uppercase">
                  Coordination Timelines
                </h4>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block">Scheduled Pickup Time</span>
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

                  <div className="p-3 bg-white rounded-xl border border-slate-200">
                    <span className="text-slate-400 block">Listing Expiry Time</span>
                    <span className="font-semibold text-slate-700">
                      {formatDisplayDate(selectedPickup.food_listing?.expiry_time)}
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

                  {selectedPickup.created_at && (
                    <div className="p-3 bg-white rounded-xl border border-slate-200">
                      <span className="text-slate-400 block">Record Created</span>
                      <span className="font-semibold text-slate-700">
                        {formatDisplayDate(selectedPickup.created_at)}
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
                      <strong className="text-amber-900 block mb-0.5">Donor Notes:</strong>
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
              <div className="p-4 rounded-2xl bg-slate-900 text-white text-xs space-y-1.5 shadow-sm">
                <div className="flex items-center gap-2 font-bold text-amber-400">
                  <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                    <path
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      strokeWidth={2}
                      d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                    />
                  </svg>
                  Pickup Verification Protocol
                </div>
                <p className="text-slate-300 leading-relaxed">
                  Upon request approval, a 6-digit verification OTP was generated for this handover. When the NGO collector arrives at your pickup address, they will present their OTP to confirm handover authenticity.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <div className="flex items-center gap-2">
                {selectedPickup.status === 'scheduled' && (
                  <button
                    onClick={() => {
                      const p = selectedPickup;
                      closeModal();
                      openScheduleModal(p);
                    }}
                    className="px-4 py-2 text-xs font-bold rounded-xl bg-amber-500 text-slate-900 hover:bg-amber-400 transition-colors shadow-xs"
                  >
                    Schedule Pickup
                  </button>
                )}
              </div>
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
      {/* MODAL 2: SCHEDULE PICKUP TIME (PATCH /schedule)          */}
      {/* ======================================================== */}
      {modalType === 'schedule' && selectedPickup && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-slate-900">Schedule Pickup Window</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Set the agreed date and time with {selectedPickup.ngo_organization_name || 'the NGO partner'}
                </p>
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

            {/* Form */}
            <form onSubmit={handleScheduleSubmit}>
              <div className="p-6 space-y-4">
                {/* Context Card */}
                <div className="p-4 bg-slate-50 rounded-2xl border border-slate-200/60 text-xs space-y-1.5">
                  <div className="font-bold text-slate-900 text-sm">
                    {selectedPickup.food_listing?.title}
                  </div>
                  <div className="text-slate-600">
                    Collecting NGO: <span className="font-semibold text-slate-800">{selectedPickup.ngo_organization_name || 'NGO'}</span>
                  </div>
                  <div className="text-slate-500 pt-1 border-t border-slate-200/60 flex flex-wrap gap-x-4">
                    {selectedPickup.food_listing?.pickup_deadline && (
                      <span>
                        Deadline: {formatDisplayDate(selectedPickup.food_listing.pickup_deadline)}
                      </span>
                    )}
                    {selectedPickup.food_listing?.expiry_time && (
                      <span>
                        Expiry: {formatDisplayDate(selectedPickup.food_listing.expiry_time)}
                      </span>
                    )}
                  </div>
                </div>

                {/* Error Banner */}
                {actionError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {actionError}
                  </div>
                )}

                {/* Datetime Input */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Agreed Pickup Date & Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    value={scheduleDateTime}
                    min={scheduleMinDate}
                    max={scheduleMaxDate || undefined}
                    onChange={(e) => setScheduleDateTime(e.target.value)}
                    required
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1">
                    Must be in the future, on or before the listing's pickup deadline and expiry time.
                  </p>
                </div>

                {/* Donor Notes */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Donor Notes / Instructions <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={scheduleNotes}
                    onChange={(e) => setScheduleNotes(e.target.value)}
                    placeholder="e.g. Please enter via back gate. Call upon arrival."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1 flex justify-between">
                    <span>Instructions will be shared with the NGO via notification.</span>
                    <span>{scheduleNotes.length}/1000</span>
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold rounded-xl bg-amber-500 text-slate-900 hover:bg-amber-400 disabled:opacity-50 transition-colors shadow-xs"
                >
                  {actionLoading ? (
                    <>
                      <LoadingSpinner size="sm" color="white" />
                      Saving...
                    </>
                  ) : (
                    'Confirm Schedule'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 3: REPORT FAILURE (PATCH /fail)                    */}
      {/* ======================================================== */}
      {modalType === 'fail' && selectedPickup && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            {/* Header */}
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
                  <h2 className="text-lg font-black text-slate-900">Report Pickup as Failed</h2>
                  <p className="text-xs text-slate-500">Record an unfulfilled collection</p>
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

            {/* Form */}
            <form onSubmit={handleFailSubmit}>
              <div className="p-6 space-y-4">
                <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200/80 text-rose-800 text-xs leading-relaxed space-y-1">
                  <strong className="block font-bold">Important Notice:</strong>
                  <p>
                    Marking this pickup as failed permanently closes the coordination for Pickup #{selectedPickup.id}. The NGO partner will be notified of the failure reason.
                  </p>
                </div>

                {/* Error Banner */}
                {actionError && (
                  <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold">
                    {actionError}
                  </div>
                )}

                {/* Reason Textarea */}
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Reason for Failure <span className="text-slate-400 font-normal">(Optional)</span>
                  </label>
                  <textarea
                    rows={3}
                    maxLength={1000}
                    value={failNotes}
                    onChange={(e) => setFailNotes(e.target.value)}
                    placeholder="e.g. NGO collector did not arrive during the scheduled window; food condition deteriorated."
                    className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-rose-500/20 focus:border-rose-500"
                  />
                  <p className="text-[11px] text-slate-400 mt-1 flex justify-between">
                    <span>This reason will be recorded on the pickup record.</span>
                    <span>{failNotes.length}/1000</span>
                  </p>
                </div>
              </div>

              {/* Footer */}
              <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={actionLoading}
                  className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={actionLoading}
                  className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold rounded-xl bg-rose-600 text-white hover:bg-rose-700 disabled:opacity-50 transition-colors shadow-xs"
                >
                  {actionLoading ? (
                    <>
                      <LoadingSpinner size="sm" color="white" />
                      Updating...
                    </>
                  ) : (
                    'Confirm Pickup Failed'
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

export default DonorPickupsPage;
