import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import ngoService, { FOOD_CATEGORIES } from '../../services/ngoService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

// Format ISO date into localized human-readable string
const formatDisplayDate = (isoString) => {
  if (!isoString) return 'Not specified';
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

// Category Icon and Styling helper
const getCategoryConfig = (category) => {
  switch (category?.toLowerCase()) {
    case 'cooked_meals':
      return {
        label: 'Cooked Meals',
        icon: '🍲',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'raw_ingredients':
      return {
        label: 'Raw Ingredients',
        icon: '🌾',
        className: 'bg-emerald-50 text-emerald-800 border-emerald-200',
      };
    case 'packaged_food':
      return {
        label: 'Packaged Food',
        icon: '📦',
        className: 'bg-blue-50 text-blue-800 border-blue-200',
      };
    case 'baked_goods':
      return {
        label: 'Baked Goods',
        icon: '🍞',
        className: 'bg-orange-50 text-orange-800 border-orange-200',
      };
    case 'fruits_vegetables':
      return {
        label: 'Fruits & Veg',
        icon: '🍎',
        className: 'bg-green-50 text-green-800 border-green-200',
      };
    case 'beverages':
      return {
        label: 'Beverages',
        icon: '🥤',
        className: 'bg-cyan-50 text-cyan-800 border-cyan-200',
      };
    default:
      return {
        label: category ? category.replace(/_/g, ' ') : 'General Food',
        icon: '🍱',
        className: 'bg-slate-50 text-slate-700 border-slate-200',
      };
  }
};

export const NgoBrowseFoodPage = () => {
  const { user } = useAuth();

  // Listings State
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Filters & Search State
  const [categoryFilter, setCategoryFilter] = useState('');
  const [cityFilter, setCityFilter] = useState('');
  const [searchInput, setSearchInput] = useState('');
  const [appliedSearch, setAppliedSearch] = useState('');

  // Pagination State
  const [page, setPage] = useState(1);
  const [perPage] = useState(9);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Detail Modal State
  const [selectedListing, setSelectedListing] = useState(null);

  // Request Submission Modal State
  const [requestModalListing, setRequestModalListing] = useState(null);
  const [requestedQty, setRequestedQty] = useState('');
  const [requestNotes, setRequestNotes] = useState('');
  const [submitLoading, setSubmitLoading] = useState(false);
  const [submitError, setSubmitError] = useState(null);
  const [submittedSuccess, setSubmittedSuccess] = useState(null);

  // Global success alert
  const [globalNotice, setGlobalNotice] = useState(null);

  // Fetch listings from GET /api/ngo/food-listings
  const fetchListings = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        per_page: perPage,
      };

      if (categoryFilter && categoryFilter.trim() !== '') {
        params.category = categoryFilter.trim();
      }
      if (cityFilter && cityFilter.trim() !== '') {
        params.city = cityFilter.trim();
      }
      if (appliedSearch && appliedSearch.trim() !== '') {
        params.search = appliedSearch.trim();
      }

      const res = await ngoService.getAvailableFoodListings(params);
      setListings(res.listings || []);

      const total = res.total ?? res.pagination?.total_items ?? 0;
      const pages = res.pages ?? res.pagination?.total_pages ?? 1;

      setTotalCount(total);
      setTotalPages(pages);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load available surplus food listings. Please retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, perPage, categoryFilter, cityFilter, appliedSearch]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  // Handle Search Submission
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    setPage(1);
    setAppliedSearch(searchInput.trim());
  };

  // Clear All Filters
  const handleClearFilters = () => {
    setCategoryFilter('');
    setCityFilter('');
    setSearchInput('');
    setAppliedSearch('');
    setPage(1);
  };

  const hasActiveFilters = Boolean(categoryFilter || cityFilter || appliedSearch);

  // Open Details Modal
  const handleOpenDetails = async (listing) => {
    setSelectedListing(listing);
    try {
      const res = await ngoService.getFoodListingDetails(listing.id);
      if (res?.listing) {
        setSelectedListing(res.listing);
      }
    } catch {
      // Gracefully fall back to already-loaded listing card data
    }
  };

  const handleCloseDetailsModal = () => {
    setSelectedListing(null);
  };

  // Open Request Submission Modal
  const handleOpenRequestModal = (listing) => {
    // If details modal was open, close it
    setSelectedListing(null);
    setRequestModalListing(listing);
    setRequestedQty(String(listing.available_quantity || ''));
    setRequestNotes('');
    setSubmitError(null);
    setSubmittedSuccess(null);
  };

  const handleCloseRequestModal = () => {
    setRequestModalListing(null);
    setRequestedQty('');
    setRequestNotes('');
    setSubmitError(null);
    setSubmittedSuccess(null);
  };

  // Submit Donation Request
  const handleRequestSubmit = async (e) => {
    e.preventDefault();
    if (!requestModalListing || submitLoading) return;

    const qtyNum = parseFloat(requestedQty);
    if (isNaN(qtyNum) || qtyNum <= 0) {
      setSubmitError('Requested quantity must be greater than zero.');
      return;
    }

    if (qtyNum > requestModalListing.available_quantity) {
      setSubmitError(
        `Requested quantity cannot exceed available quantity (${requestModalListing.available_quantity} ${requestModalListing.unit}).`
      );
      return;
    }

    // Check decimal places (max 2)
    const decimalParts = String(requestedQty).split('.');
    if (decimalParts[1] && decimalParts[1].length > 2) {
      setSubmitError('Requested quantity cannot have more than 2 decimal places.');
      return;
    }

    if (requestNotes && requestNotes.length > 500) {
      setSubmitError('Request notes cannot exceed 500 characters.');
      return;
    }

    setSubmitLoading(true);
    setSubmitError(null);

    try {
      const res = await ngoService.createDonationRequest({
        food_listing_id: requestModalListing.id,
        requested_quantity: qtyNum,
        request_notes: requestNotes,
      });

      const reqData = res.donation_request || {};
      setSubmittedSuccess({
        id: reqData.id,
        listingTitle: requestModalListing.title,
        quantity: qtyNum,
        unit: requestModalListing.unit,
        donorName: requestModalListing.donor_organization_name || 'Donor',
      });

      setGlobalNotice(
        `Donation request for "${requestModalListing.title}" submitted successfully!`
      );

      // Refresh listings directory
      fetchListings();
    } catch (err) {
      setSubmitError(
        err.response?.data?.message ||
          'Failed to submit donation request. Please check your inputs and retry.'
      );
    } finally {
      setSubmitLoading(false);
    }
  };

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* 1. Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              Browse Surplus Food
            </h1>
            <span className="inline-flex items-center px-3 py-1 rounded-full text-xs font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 shadow-2xs">
              {totalCount} Available
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Discover verified surplus meals, fresh produce, and packaged groceries from local food businesses ready for rescue.
          </p>
        </div>

        <div className="flex items-center gap-3">
          <Link
            to="/ngo/requests"
            className="inline-flex items-center gap-1.5 px-4 py-2.5 rounded-xl border border-emerald-200 bg-emerald-50 text-xs sm:text-sm font-bold text-emerald-800 hover:bg-emerald-100 transition-colors shadow-2xs"
          >
            <span>📋</span> View My Requests
          </Link>

          <button
            onClick={fetchListings}
            disabled={loading}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            title="Refresh listings"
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

      {/* Global Success Notification Alert */}
      {globalNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start justify-between gap-3 shadow-xs animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <svg className="w-5 h-5 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="font-semibold">{globalNotice}</span>
          </div>
          <button
            onClick={() => setGlobalNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* 2. Search & Filter Bar */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col sm:flex-row gap-3">
          {/* Title Search Input */}
          <div className="relative flex-1">
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search food by title (e.g. Rice, Bread, Meals)..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-slate-200 text-sm font-medium text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
            />
            <span className="absolute left-3.5 top-3 text-slate-400">🔍</span>
          </div>

          <button
            type="submit"
            className="px-5 py-2.5 bg-slate-900 hover:bg-slate-800 text-white rounded-xl text-xs sm:text-sm font-bold transition-colors shadow-2xs"
          >
            Search
          </button>
        </form>

        {/* Filter Controls Row */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-3 border-t border-slate-100">
          <div className="flex flex-wrap items-center gap-3">
            {/* Category Filter */}
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                Category:
              </label>
              <select
                value={categoryFilter}
                onChange={(e) => {
                  setCategoryFilter(e.target.value);
                  setPage(1);
                }}
                className="px-3 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 bg-white focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
              >
                {FOOD_CATEGORIES.map((c) => (
                  <option key={c.value} value={c.value}>
                    {c.label}
                  </option>
                ))}
              </select>
            </div>

            {/* City Filter */}
            <div className="flex items-center gap-2">
              <label className="text-xs font-bold text-slate-500 uppercase tracking-wider">
                City:
              </label>
              <input
                type="text"
                value={cityFilter}
                onChange={(e) => {
                  setCityFilter(e.target.value);
                  setPage(1);
                }}
                placeholder="Filter by city..."
                className="w-36 sm:w-44 px-3 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="text-xs font-bold text-rose-600 hover:text-rose-700 hover:underline flex items-center gap-1"
            >
              <span>✕</span> Clear All Filters
            </button>
          )}
        </div>
      </div>

      {/* 3. Main Listings Grid */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200">
          <LoadingSpinner size="lg" color="emerald" />
          <p className="text-sm font-medium text-slate-500">
            Finding active surplus food donations...
          </p>
        </div>
      ) : error ? (
        <div className="p-6 bg-white rounded-3xl border border-slate-200 shadow-xs">
          <ErrorMessage message={error} retry={fetchListings} />
        </div>
      ) : listings.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center shadow-xs">
          <EmptyState
            title={hasActiveFilters ? 'No matching surplus food found' : 'No available surplus food right now'}
            description={
              hasActiveFilters
                ? 'Try adjusting your search keywords, category filter, or city location to find available donations.'
                : 'All surplus donations have been claimed or expired. Check back soon as donors publish new surplus meals.'
            }
            icon={
              <div className="w-16 h-16 mx-auto rounded-2xl bg-amber-50 text-amber-700 flex items-center justify-center text-3xl">
                🍲
              </div>
            }
          />
          {hasActiveFilters && (
            <button
              onClick={handleClearFilters}
              className="mt-4 px-4 py-2 text-xs font-bold rounded-xl bg-slate-900 text-white hover:bg-slate-800 transition-colors"
            >
              Reset Filters
            </button>
          )}
        </div>
      ) : (
        <div className="space-y-6">
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
            {listings.map((listing) => {
              const catConfig = getCategoryConfig(listing.category);
              const isPartiallyClaimed = listing.status === 'partially_claimed';

              return (
                <div
                  key={listing.id}
                  className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs hover:shadow-md transition-all flex flex-col justify-between space-y-5"
                >
                  <div className="space-y-3">
                    {/* Top Badges */}
                    <div className="flex items-center justify-between gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${catConfig.className}`}
                      >
                        <span>{catConfig.icon}</span>
                        {catConfig.label}
                      </span>

                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-full border ${
                          isPartiallyClaimed
                            ? 'bg-amber-50 text-amber-800 border-amber-200'
                            : 'bg-emerald-50 text-emerald-800 border-emerald-200'
                        }`}
                      >
                        {isPartiallyClaimed ? 'Partially Claimed' : 'Available'}
                      </span>
                    </div>

                    {/* Title */}
                    <h3 className="text-lg font-black text-slate-900 leading-snug line-clamp-2">
                      {listing.title}
                    </h3>

                    {/* Portions & Donor Context */}
                    <div className="p-3.5 rounded-2xl bg-slate-50 border border-slate-100 space-y-2 text-xs">
                      <div className="flex items-center justify-between">
                        <span className="text-slate-400 font-semibold uppercase">Available Quantity</span>
                        <span className="font-black text-emerald-700 text-sm">
                          {listing.available_quantity} {listing.unit}
                        </span>
                      </div>
                      <div className="flex items-center justify-between text-slate-500 pt-1 border-t border-slate-200/60">
                        <span>Total Published:</span>
                        <span>
                          {listing.total_quantity} {listing.unit}
                        </span>
                      </div>
                    </div>

                    {/* Donor Org & Location */}
                    <div className="space-y-1 text-xs text-slate-600">
                      <div className="flex items-center gap-1.5 truncate">
                        <span>🏢</span>
                        <span className="font-bold text-slate-800 truncate">
                          {listing.donor_organization_name || 'Verified Food Donor'}
                        </span>
                        {listing.donor_organization_type && (
                          <span className="text-[10px] uppercase font-semibold text-slate-400">
                            ({listing.donor_organization_type})
                          </span>
                        )}
                      </div>
                      {listing.donor_city && (
                        <div className="flex items-center gap-1.5 text-slate-500">
                          <span>📍</span>
                          <span>{listing.donor_city}</span>
                        </div>
                      )}
                    </div>

                    {/* Timestamps */}
                    <div className="space-y-1 pt-1 text-xs text-slate-500">
                      <div>
                        <strong className="text-slate-600">Pickup Deadline:</strong>{' '}
                        <span className="text-amber-700 font-semibold">
                          {formatDisplayDate(listing.pickup_deadline)}
                        </span>
                      </div>
                      <div>
                        <strong className="text-slate-600">Listing Expiry:</strong>{' '}
                        <span>{formatDisplayDate(listing.expiry_time)}</span>
                      </div>
                    </div>

                    {/* Storage Handling Instructions Preview */}
                    {listing.storage_handling_instructions && (
                      <p className="text-xs text-slate-500 line-clamp-2 italic pt-1 border-t border-slate-100">
                        "{listing.storage_handling_instructions}"
                      </p>
                    )}
                  </div>

                  {/* Action Buttons */}
                  <div className="pt-3 border-t border-slate-100 flex items-center gap-2">
                    <button
                      onClick={() => handleOpenDetails(listing)}
                      className="flex-1 px-4 py-2 rounded-xl bg-slate-50 hover:bg-slate-100 text-slate-700 text-xs sm:text-sm font-semibold border border-slate-200 transition-colors"
                    >
                      View Details
                    </button>
                    <button
                      onClick={() => handleOpenRequestModal(listing)}
                      className="flex-1 px-4 py-2 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold shadow-xs transition-colors flex items-center justify-center gap-1"
                    >
                      <span>Request Food</span>
                    </button>
                  </div>
                </div>
              );
            })}
          </div>

          {/* 4. Server-Side Pagination */}
          {totalPages > 1 && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-4 mt-6">
              <span className="text-xs sm:text-sm text-slate-500 font-medium">
                Page <span className="font-bold text-slate-800">{page}</span> of{' '}
                <span className="font-bold text-slate-800">{totalPages}</span> ({totalCount} total listings)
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
      {/* MODAL 1: FOOD LISTING FULL DETAILS VIEW                  */}
      {/* ======================================================== */}
      {selectedListing && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-slate-900 leading-snug">
                  {selectedListing.title}
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Listing #{selectedListing.id} • Posted by{' '}
                  <strong className="text-slate-700">
                    {selectedListing.donor_organization_name || 'Donor'}
                  </strong>
                </p>
              </div>
              <button
                onClick={handleCloseDetailsModal}
                className="text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-slate-100 transition-colors"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {/* Portion & Quantity Breakdown */}
              <div className="p-5 rounded-2xl bg-emerald-50/60 border border-emerald-100 flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <span className="text-xs font-bold uppercase tracking-wider text-emerald-800/80 block">
                    Available Portion Remaining
                  </span>
                  <div className="text-2xl font-black text-emerald-900 mt-0.5">
                    {selectedListing.available_quantity} {selectedListing.unit}
                  </div>
                  <span className="text-xs text-emerald-700">
                    out of {selectedListing.total_quantity} {selectedListing.unit} original total
                  </span>
                </div>

                <div className="flex items-center gap-2">
                  {(() => {
                    const c = getCategoryConfig(selectedListing.category);
                    return (
                      <span className={`px-3 py-1.5 rounded-xl text-xs font-bold border ${c.className}`}>
                        {c.icon} {c.label}
                      </span>
                    );
                  })()}
                </div>
              </div>

              {/* Safety & Time Milestones */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Time & Handling Milestones
                </h4>

                <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 text-xs">
                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block font-medium">Prepared At</span>
                    <span className="font-bold text-slate-800 text-sm mt-0.5 block">
                      {formatDisplayDate(selectedListing.prepared_at)}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block font-medium">Pickup Deadline</span>
                    <span className="font-bold text-amber-700 text-sm mt-0.5 block">
                      {formatDisplayDate(selectedListing.pickup_deadline)}
                    </span>
                  </div>

                  <div className="p-3.5 rounded-xl bg-slate-50 border border-slate-100">
                    <span className="text-slate-400 block font-medium">Food Expiry</span>
                    <span className="font-bold text-rose-700 text-sm mt-0.5 block">
                      {formatDisplayDate(selectedListing.expiry_time)}
                    </span>
                  </div>
                </div>
              </div>

              {/* Storage & Handling Instructions */}
              <div className="space-y-2">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Storage & Handling Instructions
                </h4>
                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-700 leading-relaxed whitespace-pre-line">
                  {selectedListing.storage_handling_instructions ||
                    'Standard hygienic food storage and handling guidelines apply. Please transport under appropriate temperature control.'}
                </div>
              </div>

              {/* Donor Organization Details */}
              <div className="space-y-3">
                <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Donor Organization Information
                </h4>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                  <div>
                    <span className="text-slate-400 block font-medium">Donor Name</span>
                    <span className="font-bold text-slate-800 text-sm">
                      {selectedListing.donor_organization_name || 'Verified Establishment'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Establishment Type</span>
                    <span className="font-bold text-slate-800 capitalize">
                      {selectedListing.donor_organization_type || 'Commercial Donor'}
                    </span>
                  </div>
                  <div>
                    <span className="text-slate-400 block font-medium">Location</span>
                    <span className="font-bold text-slate-800">
                      📍 {selectedListing.donor_city || 'City on file'}
                    </span>
                  </div>
                </div>
              </div>

              {/* Donor Privacy Notice */}
              <div className="p-4 rounded-2xl bg-slate-900 text-white text-xs space-y-1.5 shadow-sm">
                <div className="flex items-center gap-2 font-bold text-amber-400">
                  <span>🔒</span> Donor Privacy Protected
                </div>
                <p className="text-slate-300 leading-relaxed">
                  In accordance with FoodBridge food safety and partner privacy protocols, exact street pickup addresses and personal donor telephone numbers are released exclusively to authorized NGO collectors upon donor claim approval.
                </p>
              </div>
            </div>

            {/* Modal Footer */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between">
              <button
                onClick={() => handleOpenRequestModal(selectedListing)}
                className="px-5 py-2.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 text-xs sm:text-sm font-bold shadow-xs transition-colors flex items-center gap-1.5"
              >
                <span>Request This Food</span>
              </button>

              <button
                onClick={handleCloseDetailsModal}
                className="px-5 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Close
              </button>
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODAL 2: SUBMIT DONATION CLAIM REQUEST (POST /requests)   */}
      {/* ======================================================== */}
      {requestModalListing && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            {/* Header */}
            <div className="px-6 py-5 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h2 className="text-xl font-black text-slate-900">Request Food Donation</h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Submit a claim request to {requestModalListing.donor_organization_name || 'the donor'}
                </p>
              </div>
              <button
                onClick={handleCloseRequestModal}
                disabled={submitLoading}
                className="text-slate-400 hover:text-slate-600 p-2 rounded-xl hover:bg-slate-100 transition-colors disabled:opacity-40"
              >
                <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
                </svg>
              </button>
            </div>

            {submittedSuccess ? (
              /* Success View */
              <div className="p-6 text-center space-y-4">
                <div className="w-14 h-14 rounded-2xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-3xl mx-auto shadow-2xs">
                  ✓
                </div>
                <div className="space-y-1">
                  <h3 className="text-lg font-black text-slate-900">
                    Request Submitted Successfully!
                  </h3>
                  <p className="text-xs text-slate-500 max-w-sm mx-auto leading-relaxed">
                    Claim Request #{submittedSuccess.id} for{' '}
                    <strong className="text-slate-800">
                      {submittedSuccess.quantity} {submittedSuccess.unit}
                    </strong>{' '}
                    of "{submittedSuccess.listingTitle}" has been sent to{' '}
                    <strong className="text-slate-800">{submittedSuccess.donorName}</strong>.
                  </p>
                </div>

                <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs text-slate-600 text-left space-y-1">
                  <div className="font-bold text-slate-800">What happens next:</div>
                  <ul className="list-disc pl-4 space-y-1 text-slate-500">
                    <li>The donor will review your request.</li>
                    <li>Upon approval, a collection window will be scheduled and an OTP generated.</li>
                    <li>You will receive an in-app notification when the donor responds.</li>
                  </ul>
                </div>

                <div className="pt-2 flex flex-col sm:flex-row items-center gap-3">
                  <Link
                    to="/ngo/requests"
                    onClick={handleCloseRequestModal}
                    className="w-full sm:flex-1 py-2.5 px-4 bg-emerald-600 hover:bg-emerald-700 text-white font-bold text-xs sm:text-sm rounded-xl text-center shadow-xs transition-colors"
                  >
                    View in My Requests →
                  </Link>
                  <button
                    onClick={handleCloseRequestModal}
                    className="w-full sm:flex-1 py-2.5 px-4 bg-white border border-slate-200 hover:bg-slate-50 text-slate-700 font-semibold text-xs sm:text-sm rounded-xl transition-colors"
                  >
                    Browse More Food
                  </button>
                </div>
              </div>
            ) : (
              /* Submission Form */
              <form onSubmit={handleRequestSubmit}>
                <div className="p-6 space-y-4">
                  {/* Context Summary Card */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200/80 text-xs space-y-1.5">
                    <div className="font-bold text-slate-900 text-sm">
                      {requestModalListing.title}
                    </div>
                    <div className="text-slate-600 flex items-center justify-between">
                      <span>Donor: <strong>{requestModalListing.donor_organization_name || 'Food Donor'}</strong></span>
                      {requestModalListing.donor_city && <span>📍 {requestModalListing.donor_city}</span>}
                    </div>
                    <div className="pt-1 border-t border-slate-200/60 flex items-center justify-between font-semibold">
                      <span className="text-slate-500">Available to Claim:</span>
                      <span className="text-emerald-700 font-bold text-sm">
                        {requestModalListing.available_quantity} {requestModalListing.unit}
                      </span>
                    </div>
                  </div>

                  {/* Error Banner */}
                  {submitError && (
                    <div className="p-3.5 rounded-xl bg-rose-50 border border-rose-200 text-rose-700 text-xs font-semibold leading-relaxed">
                      {submitError}
                    </div>
                  )}

                  {/* Quantity Input */}
                  <div>
                    <div className="flex items-center justify-between mb-1.5">
                      <label className="text-xs font-bold text-slate-700 uppercase tracking-wider">
                        Requested Quantity ({requestModalListing.unit}) <span className="text-rose-500">*</span>
                      </label>
                      <button
                        type="button"
                        onClick={() => setRequestedQty(String(requestModalListing.available_quantity))}
                        className="text-[11px] font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
                      >
                        Claim All ({requestModalListing.available_quantity} {requestModalListing.unit})
                      </button>
                    </div>

                    <input
                      type="number"
                      step="any"
                      min="0.01"
                      max={requestModalListing.available_quantity}
                      value={requestedQty}
                      onChange={(e) => setRequestedQty(e.target.value)}
                      required
                      placeholder={`e.g. ${requestModalListing.available_quantity}`}
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm font-bold text-slate-900 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                    <p className="text-[11px] text-slate-400 mt-1">
                      Must be greater than 0 and at most {requestModalListing.available_quantity} {requestModalListing.unit}.
                    </p>
                  </div>

                  {/* Request Notes */}
                  <div>
                    <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                      Request Notes / Purpose <span className="text-slate-400 font-normal">(Optional)</span>
                    </label>
                    <textarea
                      rows={3}
                      maxLength={500}
                      value={requestNotes}
                      onChange={(e) => setRequestNotes(e.target.value)}
                      placeholder="e.g. Claiming for our evening community kitchen; will collect with insulated thermal containers."
                      className="w-full px-4 py-2.5 rounded-xl border border-slate-200 text-sm text-slate-800 placeholder-slate-400 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 focus:border-emerald-500"
                    />
                    <p className="text-[11px] text-slate-400 mt-1 flex justify-between">
                      <span>Shared directly with the donor.</span>
                      <span>{requestNotes.length}/500</span>
                    </p>
                  </div>
                </div>

                {/* Footer */}
                <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
                  <button
                    type="button"
                    onClick={handleCloseRequestModal}
                    disabled={submitLoading}
                    className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
                  >
                    Cancel
                  </button>
                  <button
                    type="submit"
                    disabled={submitLoading}
                    className="inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold rounded-xl bg-amber-500 text-slate-950 hover:bg-amber-400 disabled:opacity-50 transition-colors shadow-xs"
                  >
                    {submitLoading ? (
                      <>
                        <LoadingSpinner size="sm" color="slate-900" />
                        <span>Submitting...</span>
                      </>
                    ) : (
                      'Submit Claim Request'
                    )}
                  </button>
                </div>
              </form>
            )}
          </div>
        </div>
      )}
    </div>
  );
};

export default NgoBrowseFoodPage;
