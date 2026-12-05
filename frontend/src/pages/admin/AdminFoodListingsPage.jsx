import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import adminService, {
  ADMIN_FOOD_CATEGORIES,
  ADMIN_FOOD_STATUSES,
} from '../../services/adminService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

// Helper to format ISO date nicely
const formatDisplayDate = (isoString) => {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
};

// Category config mapping
const getCategoryConfig = (category) => {
  const match = ADMIN_FOOD_CATEGORIES.find((c) => c.value === category);
  if (match && match.value) {
    return {
      label: match.label,
      icon: match.icon,
      className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    };
  }
  return {
    label: category ? category.replace(/_/g, ' ') : 'Food Item',
    icon: '🍱',
    className: 'bg-slate-50 text-slate-700 border-slate-200',
  };
};

// Status badge mapping
const getListingStatusBadge = (status) => {
  switch (status?.toLowerCase()) {
    case 'available':
      return {
        label: 'Available',
        className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        dotClass: 'bg-emerald-500 animate-pulse',
      };
    case 'partially_claimed':
      return {
        label: 'Partially Claimed',
        className: 'bg-blue-100 text-blue-800 border-blue-200',
        dotClass: 'bg-blue-500',
      };
    case 'fully_claimed':
      return {
        label: 'Fully Claimed',
        className: 'bg-purple-100 text-purple-800 border-purple-200',
        dotClass: 'bg-purple-500',
      };
    case 'expired':
      return {
        label: 'Expired',
        className: 'bg-amber-100 text-amber-800 border-amber-200',
        dotClass: 'bg-amber-500',
      };
    case 'cancelled':
      return {
        label: 'Cancelled (Delisted)',
        className: 'bg-rose-100 text-rose-800 border-rose-200',
        dotClass: 'bg-rose-500',
      };
    default:
      return {
        label: status || 'Unknown',
        className: 'bg-slate-100 text-slate-700 border-slate-200',
        dotClass: 'bg-slate-400',
      };
  }
};

export const AdminFoodListingsPage = () => {
  const { user } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Search & Filter State (synced from URL search params)
  const initialStatus = searchParams.get('status') || '';
  const initialCategory = searchParams.get('category') || '';
  const initialSearch = searchParams.get('search') || '';
  const initialOrg = searchParams.get('organization_name') || '';
  const initialCity = searchParams.get('city') || '';
  const initialPage = Number(searchParams.get('page')) || 1;

  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [categoryFilter, setCategoryFilter] = useState(initialCategory);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [activeSearch, setActiveSearch] = useState(initialSearch);
  const [orgFilter, setOrgFilter] = useState(initialOrg);
  const [activeOrg, setActiveOrg] = useState(initialOrg);
  const [cityFilter, setCityFilter] = useState(initialCity);
  const [activeCity, setActiveCity] = useState(initialCity);
  const [page, setPage] = useState(initialPage);
  const [perPage] = useState(10);

  // Listing Data State
  const [listings, setListings] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successNotice, setSuccessNotice] = useState(null);

  // Detail Modal State
  const [detailListingId, setDetailListingId] = useState(null);
  const [detailListing, setDetailListing] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  // Moderation (Cancel) Modal State
  const [moderationTarget, setModerationTarget] = useState(null);
  const [moderationReason, setModerationReason] = useState('');
  const [moderationLoading, setModerationLoading] = useState(false);
  const [moderationError, setModerationError] = useState(null);

  // Sync state to URL search params
  const updateUrlParams = useCallback(
    (newStatus, newCategory, newSearch, newOrg, newCity, newPage) => {
      const params = {};
      if (newStatus) params.status = newStatus;
      if (newCategory) params.category = newCategory;
      if (newSearch) params.search = newSearch;
      if (newOrg) params.organization_name = newOrg;
      if (newCity) params.city = newCity;
      if (newPage > 1) params.page = String(newPage);
      setSearchParams(params, { replace: true });
    },
    [setSearchParams]
  );

  // Fetch food listings from GET /api/admin/food-listings
  const fetchFoodListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        per_page: perPage,
      };
      if (statusFilter) params.status = statusFilter;
      if (categoryFilter) params.category = categoryFilter;
      if (activeSearch) params.search = activeSearch;
      if (activeOrg) params.organization_name = activeOrg;
      if (activeCity) params.city = activeCity;

      const data = await adminService.getFoodListings(params);
      setListings(data.food_listings || []);
      setTotalPages(data.pagination?.total_pages || 1);
      setTotalItems(data.pagination?.total_items || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load food listings. Please check connection and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, perPage, statusFilter, categoryFilter, activeSearch, activeOrg, activeCity]);

  useEffect(() => {
    fetchFoodListings();
  }, [fetchFoodListings]);

  // Handle Search Submission
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const cleanSearch = searchInput.trim();
    const cleanOrg = orgFilter.trim();
    const cleanCity = cityFilter.trim();

    setActiveSearch(cleanSearch);
    setActiveOrg(cleanOrg);
    setActiveCity(cleanCity);
    setPage(1);
    updateUrlParams(statusFilter, categoryFilter, cleanSearch, cleanOrg, cleanCity, 1);
  };

  // Handle Status Filter Change
  const handleStatusChange = (e) => {
    const val = e.target.value;
    setStatusFilter(val);
    setPage(1);
    updateUrlParams(val, categoryFilter, activeSearch, activeOrg, activeCity, 1);
  };

  // Handle Category Filter Change
  const handleCategoryChange = (e) => {
    const val = e.target.value;
    setCategoryFilter(val);
    setPage(1);
    updateUrlParams(statusFilter, val, activeSearch, activeOrg, activeCity, 1);
  };

  // Clear all filters
  const handleClearFilters = () => {
    setStatusFilter('');
    setCategoryFilter('');
    setSearchInput('');
    setActiveSearch('');
    setOrgFilter('');
    setActiveOrg('');
    setCityFilter('');
    setActiveCity('');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters = Boolean(
    statusFilter || categoryFilter || activeSearch || activeOrg || activeCity
  );

  // Fetch single food listing detail
  const handleOpenDetails = async (listingId) => {
    setDetailListingId(listingId);
    setDetailLoading(true);
    setDetailError(null);
    try {
      const data = await adminService.getFoodListingDetails(listingId);
      setDetailListing(data.food_listing || null);
    } catch (err) {
      setDetailError(
        err.response?.data?.message || 'Failed to retrieve food listing details.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseDetails = () => {
    setDetailListingId(null);
    setDetailListing(null);
    setDetailError(null);
  };

  // Open Moderation Modal
  const handleOpenModeration = (listing) => {
    setModerationTarget(listing);
    setModerationReason('');
    setModerationError(null);
  };

  const handleCloseModeration = () => {
    if (moderationLoading) return;
    setModerationTarget(null);
    setModerationReason('');
    setModerationError(null);
  };

  // Execute Moderation (Cancel)
  const handleConfirmModeration = async () => {
    if (!moderationTarget) return;
    setModerationLoading(true);
    setModerationError(null);

    try {
      const res = await adminService.moderateFoodListing(
        moderationTarget.id,
        'cancel',
        moderationReason
      );

      setSuccessNotice(
        res?.message || `Food listing #${moderationTarget.id} was successfully moderated (cancelled).`
      );
      handleCloseModeration();

      // If detail modal is open for this listing, update or re-fetch it
      if (detailListingId === moderationTarget.id) {
        handleOpenDetails(moderationTarget.id);
      }

      // Refresh listings directory
      fetchFoodListings();
    } catch (err) {
      setModerationError(
        err.response?.data?.message ||
          'Failed to moderate food listing. Please review the requirements and retry.'
      );
    } finally {
      setModerationLoading(false);
    }
  };

  // Helper to determine if a listing is eligible for moderation
  const isEligibleForModeration = (listing) => {
    if (!listing) return false;
    return listing.status === 'available' || listing.status === 'partially_claimed';
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
              Admin Moderation
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Phase 8B Food Listing Moderation API
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-2.5">
            Food Listing Moderation
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Monitor published surplus food donations across all food donors, verify food safety compliance, and delist non-compliant or hazardous listings.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Link
            to="/admin/dashboard"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            ← Back to Dashboard
          </Link>

          <button
            onClick={fetchFoodListings}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            title="Refresh listings directory"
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

      {/* Filter and Search Bar */}
      <div className="bg-white p-5 sm:p-6 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
        <form onSubmit={handleSearchSubmit} className="space-y-3">
          <div className="grid grid-cols-1 md:grid-cols-12 gap-3">
            {/* Title Keyword Search */}
            <div className="md:col-span-4 relative">
              <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
                🔍
              </span>
              <input
                type="text"
                value={searchInput}
                onChange={(e) => setSearchInput(e.target.value)}
                placeholder="Search by listing title..."
                className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
              />
            </div>

            {/* Status Filter */}
            <div className="md:col-span-2">
              <select
                value={statusFilter}
                onChange={handleStatusChange}
                className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
              >
                {ADMIN_FOOD_STATUSES.map((s) => (
                  <option key={s.value} value={s.value}>
                    {s.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Category Filter */}
            <div className="md:col-span-2">
              <select
                value={categoryFilter}
                onChange={handleCategoryChange}
                className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
              >
                {ADMIN_FOOD_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* Organization Search */}
            <div className="md:col-span-2">
              <input
                type="text"
                value={orgFilter}
                onChange={(e) => setOrgFilter(e.target.value)}
                placeholder="Donor org..."
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
              />
            </div>

            {/* City Search */}
            <div className="md:col-span-2">
              <input
                type="text"
                value={cityFilter}
                onChange={(e) => setCityFilter(e.target.value)}
                placeholder="City..."
                className="w-full px-3 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
              />
            </div>
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3 pt-2">
            <div className="flex items-center gap-2">
              <button
                type="submit"
                className="px-5 py-2 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold hover:bg-slate-800 transition-colors shadow-xs"
              >
                Filter Listings
              </button>

              {hasActiveFilters && (
                <button
                  type="button"
                  onClick={handleClearFilters}
                  className="px-4 py-2 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
                >
                  Clear Filters
                </button>
              )}
            </div>

            {/* Quick Status Presets */}
            <div className="flex flex-wrap items-center gap-1.5 text-xs">
              <span className="text-slate-400 font-medium">Quick Filter:</span>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('available');
                  setPage(1);
                  updateUrlParams('available', categoryFilter, activeSearch, activeOrg, activeCity, 1);
                }}
                className={`px-3 py-1 rounded-full font-bold transition-all ${
                  statusFilter === 'available'
                    ? 'bg-emerald-600 text-white shadow-xs'
                    : 'bg-emerald-50 text-emerald-800 border border-emerald-200 hover:bg-emerald-100'
                }`}
              >
                Available Only
              </button>
              <button
                type="button"
                onClick={() => {
                  setStatusFilter('partially_claimed');
                  setPage(1);
                  updateUrlParams('partially_claimed', categoryFilter, activeSearch, activeOrg, activeCity, 1);
                }}
                className={`px-3 py-1 rounded-full font-bold transition-all ${
                  statusFilter === 'partially_claimed'
                    ? 'bg-blue-600 text-white shadow-xs'
                    : 'bg-blue-50 text-blue-800 border border-blue-200 hover:bg-blue-100'
                }`}
              >
                Partially Claimed
              </button>
            </div>
          </div>
        </form>

        <div className="flex items-center justify-between text-xs pt-3 border-t border-slate-100 text-slate-500 font-medium">
          <span>
            {hasActiveFilters ? 'Filtered results' : 'All listings archive'}
          </span>
          <span>
            Showing <strong className="text-slate-800">{listings.length}</strong> of{' '}
            <strong className="text-slate-800">{totalItems}</strong> listings
          </span>
        </div>
      </div>

      {/* Listings Directory Feed */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <LoadingSpinner size="lg" color="emerald" />
          <p className="text-sm font-medium text-slate-500">Loading food listings directory...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <ErrorMessage message={error} retry={fetchFoodListings} />
        </div>
      ) : listings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center shadow-xs">
          <EmptyState
            title="No food listings found"
            description={
              hasActiveFilters
                ? 'No food donation listings match your selected category, status, or search filters.'
                : 'There are currently no food listings recorded in the platform.'
            }
            icon={
              <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center text-3xl">
                🍲
              </div>
            }
            action={
              hasActiveFilters ? (
                <button
                  onClick={handleClearFilters}
                  className="mt-4 px-4 py-2 rounded-xl bg-purple-700 text-white text-xs sm:text-sm font-bold hover:bg-purple-800 transition-colors"
                >
                  Clear All Filters
                </button>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Desktop Table View */}
          <div className="hidden lg:block bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-4 px-6">Food Listing</th>
                    <th className="py-4 px-6">Donor & City</th>
                    <th className="py-4 px-6">Quantity & Progress</th>
                    <th className="py-4 px-6">Status</th>
                    <th className="py-4 px-6">Deadlines</th>
                    <th className="py-4 px-6 text-right">Moderation Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {listings.map((item) => {
                    const catConfig = getCategoryConfig(item.category);
                    const statusBadge = getListingStatusBadge(item.status);
                    const canModerate = isEligibleForModeration(item);

                    const claimPercent =
                      item.total_quantity > 0
                        ? Math.max(
                            0,
                            Math.min(
                              100,
                              Math.round(
                                ((item.total_quantity - item.available_quantity) /
                                  item.total_quantity) *
                                  100
                              )
                            )
                          )
                        : 0;

                    return (
                      <tr
                        key={item.id}
                        className={`hover:bg-slate-50/60 transition-colors ${
                          item.status === 'cancelled' ? 'bg-rose-50/20' : ''
                        }`}
                      >
                        {/* Food Listing */}
                        <td className="py-4 px-6">
                          <div className="flex items-start gap-3">
                            <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-800 text-lg flex items-center justify-center shrink-0 border border-emerald-200">
                              {catConfig.icon}
                            </div>
                            <div className="min-w-0 max-w-xs">
                              <p className="font-bold text-slate-900 leading-snug truncate">
                                {item.title}
                              </p>
                              <div className="flex items-center gap-1.5 mt-1">
                                <span className={`text-[10px] font-bold uppercase tracking-wider px-2 py-0.5 rounded border ${catConfig.className}`}>
                                  {catConfig.label}
                                </span>
                                <span className="text-[11px] text-slate-400 font-mono">
                                  #{item.id}
                                </span>
                              </div>
                            </div>
                          </div>
                        </td>

                        {/* Donor & City */}
                        <td className="py-4 px-6">
                          <div>
                            <p className="font-semibold text-slate-800 leading-tight">
                              {item.donor_organization_name || 'Organization unset'}
                            </p>
                            <p className="text-xs text-slate-500 mt-0.5">
                              {item.donor_city || 'City unset'}
                            </p>
                          </div>
                        </td>

                        {/* Quantity & Progress */}
                        <td className="py-4 px-6">
                          <div>
                            <p className="font-bold text-slate-800">
                              <span className="text-emerald-700">{item.available_quantity}</span> / {item.total_quantity} {item.unit}
                            </p>
                            <div className="w-32 bg-slate-100 rounded-full h-1.5 mt-1.5 overflow-hidden">
                              <div
                                className="bg-emerald-600 h-1.5 rounded-full"
                                style={{ width: `${claimPercent}%` }}
                                title={`${claimPercent}% claimed`}
                              />
                            </div>
                            <span className="text-[10px] text-slate-400 mt-0.5 block font-medium">
                              {claimPercent}% claimed
                            </span>
                          </div>
                        </td>

                        {/* Status */}
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${statusBadge.className}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
                            {statusBadge.label}
                          </span>
                        </td>

                        {/* Deadlines */}
                        <td className="py-4 px-6 text-xs text-slate-500 space-y-0.5">
                          <div>
                            <span className="font-semibold text-slate-700">Expiry:</span>{' '}
                            {formatDisplayDate(item.expiry_time)}
                          </div>
                          <div>
                            <span className="font-semibold text-slate-700">Pickup by:</span>{' '}
                            {formatDisplayDate(item.pickup_deadline)}
                          </div>
                        </td>

                        {/* Moderation Actions */}
                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            <button
                              onClick={() => handleOpenDetails(item.id)}
                              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors shadow-2xs"
                              title="Inspect full listing metadata"
                            >
                              Details
                            </button>

                            {canModerate ? (
                              <button
                                onClick={() => handleOpenModeration(item)}
                                className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-colors shadow-2xs"
                                title="Delist or cancel non-compliant food listing"
                              >
                                Cancel (Moderate)
                              </button>
                            ) : (
                              <span
                                className="text-[11px] font-semibold text-slate-400 px-2 py-1 bg-slate-50 rounded-lg border border-slate-100"
                                title="Cannot moderate closed, expired, or already cancelled listings"
                              >
                                {item.status === 'cancelled' ? 'Delisted' : 'Closed'}
                              </span>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card Feed */}
          <div className="lg:hidden space-y-3">
            {listings.map((item) => {
              const catConfig = getCategoryConfig(item.category);
              const statusBadge = getListingStatusBadge(item.status);
              const canModerate = isEligibleForModeration(item);

              return (
                <div
                  key={item.id}
                  className={`bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-3 ${
                    item.status === 'cancelled' ? 'border-rose-200 bg-rose-50/10' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-start gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-emerald-50 text-emerald-800 text-lg flex items-center justify-center shrink-0 border border-emerald-200">
                        {catConfig.icon}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 leading-tight">
                          {item.title}
                        </h3>
                        <p className="text-xs text-slate-500 mt-0.5">
                          {item.donor_organization_name || 'Donor'} • {item.donor_city || 'City'}
                        </p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusBadge.className}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
                      {statusBadge.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
                    <div>
                      <span className="text-slate-400 font-medium block">Category:</span>
                      <span className="font-bold text-slate-800 capitalize mt-0.5 block">
                        {catConfig.label}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-medium block">Quantity Available:</span>
                      <span className="font-bold text-emerald-700 mt-0.5 block">
                        {item.available_quantity} / {item.total_quantity} {item.unit}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-medium block">Expiry:</span>
                      <span className="font-semibold text-slate-700 mt-0.5 block">
                        {formatDisplayDate(item.expiry_time)}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-medium block">Pickup Deadline:</span>
                      <span className="font-semibold text-slate-700 mt-0.5 block">
                        {formatDisplayDate(item.pickup_deadline)}
                      </span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                    <button
                      onClick={() => handleOpenDetails(item.id)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      View Details
                    </button>

                    {canModerate && (
                      <button
                        onClick={() => handleOpenModeration(item)}
                        className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-colors"
                      >
                        Cancel Listing
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-4 mt-4">
              <span className="text-xs sm:text-sm text-slate-500 font-medium">
                Page <span className="font-bold text-slate-800">{page}</span> of{' '}
                <span className="font-bold text-slate-800">{totalPages}</span> ({totalItems} total)
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const prev = Math.max(page - 1, 1);
                    setPage(prev);
                    updateUrlParams(statusFilter, categoryFilter, activeSearch, activeOrg, activeCity, prev);
                  }}
                  disabled={page <= 1}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  onClick={() => {
                    const next = Math.min(page + 1, totalPages);
                    setPage(next);
                    updateUrlParams(statusFilter, categoryFilter, activeSearch, activeOrg, activeCity, next);
                  }}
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
      {/* FOOD LISTING DETAILS MODAL (GET .../food-listings/<id>)   */}
      {/* ======================================================== */}
      {detailListingId && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn my-8">
            {/* Modal Header */}
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900">Food Listing Dossier</h3>
                <p className="text-xs text-slate-500">
                  Listing ID: #{detailListingId} • Administrative Inspection & Moderation
                </p>
              </div>
              <button
                onClick={handleCloseDetails}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center text-sm font-bold shadow-2xs"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {detailLoading ? (
                <div className="py-16 flex flex-col items-center justify-center space-y-3">
                  <LoadingSpinner size="md" color="emerald" />
                  <p className="text-xs text-slate-500">Loading food listing dossier...</p>
                </div>
              ) : detailError ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                  {detailError}
                </div>
              ) : detailListing ? (
                <div className="space-y-6">
                  {/* Title and Badges Banner */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Listing Information
                      </span>
                      <h4 className="text-lg font-black text-slate-900 mt-0.5">
                        {detailListing.title}
                      </h4>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Donor ID #{detailListing.donor_id} • Posted {formatDisplayDate(detailListing.created_at)}
                      </p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                          getListingStatusBadge(detailListing.status).className
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            getListingStatusBadge(detailListing.status).dotClass
                          }`}
                        />
                        {getListingStatusBadge(detailListing.status).label}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ${
                          getCategoryConfig(detailListing.category).className
                        }`}
                      >
                        {getCategoryConfig(detailListing.category).icon}{' '}
                        {getCategoryConfig(detailListing.category).label}
                      </span>
                    </div>
                  </div>

                  {/* Quantities & Schedule Grid */}
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs">
                    <div className="p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="text-slate-400 font-medium block">Total Quantity</span>
                      <span className="font-black text-slate-800 text-sm mt-1 block">
                        {detailListing.total_quantity} {detailListing.unit}
                      </span>
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="text-slate-400 font-medium block">Available Now</span>
                      <span className="font-black text-emerald-700 text-sm mt-1 block">
                        {detailListing.available_quantity} {detailListing.unit}
                      </span>
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="text-slate-400 font-medium block">Prepared At</span>
                      <span className="font-bold text-slate-800 mt-1 block">
                        {formatDisplayDate(detailListing.prepared_at)}
                      </span>
                    </div>

                    <div className="p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="text-slate-400 font-medium block">Expiry Time</span>
                      <span className="font-bold text-rose-700 mt-1 block">
                        {formatDisplayDate(detailListing.expiry_time)}
                      </span>
                    </div>
                  </div>

                  {/* Pickup Deadline & Address */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 space-y-2 text-xs">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                        Logistics & Location
                      </span>
                      <span className="font-bold text-amber-800 bg-amber-50 px-2 py-0.5 rounded border border-amber-200">
                        Pickup Deadline: {formatDisplayDate(detailListing.pickup_deadline)}
                      </span>
                    </div>

                    <div className="pt-1">
                      <span className="text-slate-500 font-medium block">Pickup Address:</span>
                      <p className="font-bold text-slate-900 mt-0.5 whitespace-pre-line">
                        {detailListing.pickup_address || 'Address not specified'}
                      </p>
                    </div>

                    {detailListing.storage_handling_instructions && (
                      <div className="pt-2 border-t border-slate-200">
                        <span className="text-slate-500 font-medium block">Storage & Handling:</span>
                        <p className="text-slate-700 mt-0.5 bg-white p-2 rounded-lg border border-slate-200">
                          {detailListing.storage_handling_instructions}
                        </p>
                      </div>
                    )}
                  </div>

                  {/* Donor Organization & Authorized Contact */}
                  <div className="p-5 rounded-2xl bg-amber-50/40 border border-amber-200/80 space-y-3">
                    <div className="flex items-center gap-2 text-amber-900 font-black text-sm">
                      <span>🏢</span>
                      <span>Donor Organization Profile</span>
                    </div>

                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                      <div>
                        <span className="text-slate-500 font-medium block">Organization:</span>
                        <span className="font-bold text-slate-900 block mt-0.5">
                          {detailListing.donor_organization_name || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 font-medium block">City & Pincode:</span>
                        <span className="font-bold text-slate-900 block mt-0.5">
                          {detailListing.donor_profile?.city || detailListing.donor_city || '—'} –{' '}
                          {detailListing.donor_profile?.pincode || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 font-medium block">Contact Person:</span>
                        <span className="font-bold text-slate-900 block mt-0.5">
                          {detailListing.donor_profile?.contact_person || detailListing.donor?.full_name || '—'}
                        </span>
                      </div>
                      <div>
                        <span className="text-slate-500 font-medium block">Authorized Phone:</span>
                        <span className="font-bold text-slate-900 block mt-0.5 font-mono">
                          {detailListing.donor_profile?.phone || detailListing.donor?.phone || '—'}
                        </span>
                      </div>
                      {detailListing.donor_profile?.fssai_license_no && (
                        <div className="sm:col-span-2">
                          <span className="text-slate-500 font-medium block">FSSAI License No:</span>
                          <span className="font-bold text-slate-900 block mt-0.5 font-mono">
                            {detailListing.donor_profile.fssai_license_no}
                          </span>
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Image Preview if available */}
                  {detailListing.image_url && (
                    <div className="space-y-1.5 text-xs">
                      <span className="text-slate-500 font-medium block">Attached Photo Preview:</span>
                      <img
                        src={detailListing.image_url}
                        alt={detailListing.title}
                        className="w-full max-h-56 object-cover rounded-2xl border border-slate-200"
                        onError={(e) => {
                          e.target.style.display = 'none';
                        }}
                      />
                    </div>
                  )}

                  {/* Security Notice */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-center gap-2">
                    <span>🔒</span>
                    <span>
                      Private authentication keys and secrets are protected and omitted from all admin responses.
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Modal Footer with Actions */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCloseDetails}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Close Dossier
              </button>

              {detailListing && isEligibleForModeration(detailListing) && (
                <button
                  type="button"
                  onClick={() => {
                    handleCloseDetails();
                    handleOpenModeration(detailListing);
                  }}
                  className="px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors shadow-xs"
                >
                  Cancel Listing (Moderate)
                </button>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODERATION (CANCEL) CONFIRMATION MODAL                   */}
      {/* ======================================================== */}
      {moderationTarget && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div className="w-12 h-12 rounded-2xl bg-rose-100 text-rose-800 flex items-center justify-center text-2xl shrink-0">
                  ⚠️
                </div>
                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    Moderate Food Listing
                  </h3>
                  <p className="text-xs text-slate-500">
                    Listing #{moderationTarget.id}: <strong className="text-slate-800">{moderationTarget.title}</strong>
                  </p>
                </div>
              </div>

              {/* Explanatory Policy Notice */}
              <div className="p-4 rounded-2xl bg-rose-50/70 border border-rose-200 text-xs text-rose-900 leading-relaxed space-y-2">
                <p className="font-bold">
                  Administrative Soft Delisting Action:
                </p>
                <p>
                  This action will mark the listing status as <strong>CANCELLED</strong> and notify the donor. NGOs will immediately be prevented from submitting new donation claims.
                </p>
                <p className="text-[11px] text-rose-800/80">
                  Note: This is a soft cancellation, NOT a physical deletion. Quantities and existing completed claim histories are preserved for platform audit integrity.
                </p>
              </div>

              {/* Optional Reason Textarea */}
              <div className="space-y-1.5">
                <label className="text-xs font-bold text-slate-700 block">
                  Moderation Reason (Optional)
                </label>
                <textarea
                  rows={3}
                  maxLength={500}
                  value={moderationReason}
                  onChange={(e) => setModerationReason(e.target.value)}
                  placeholder="Specify violation (e.g. hygiene hazard, mislabelled ingredients, expired batch)..."
                  className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
                />
                <div className="text-right text-[11px] text-slate-400">
                  {moderationReason.length} / 500 characters
                </div>
              </div>

              {/* Error Alert */}
              {moderationError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  {moderationError}
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCloseModeration}
                disabled={moderationLoading}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmModeration}
                disabled={moderationLoading}
                className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold rounded-xl bg-rose-600 hover:bg-rose-700 text-white transition-colors shadow-xs disabled:opacity-50"
              >
                {moderationLoading ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Processing Moderation...</span>
                  </>
                ) : (
                  'Confirm Cancellation'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminFoodListingsPage;
