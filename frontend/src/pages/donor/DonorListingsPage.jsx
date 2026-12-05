import React, { useState, useEffect, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import foodListingService, {
  FOOD_CATEGORIES,
  FOOD_UNITS,
  FOOD_STATUSES,
} from '../../services/foodListingService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

// Helper to convert ISO string to datetime-local format YYYY-MM-DDTHH:MM
const toDateTimeLocal = (isoString) => {
  if (!isoString) return '';
  const d = new Date(isoString);
  const pad = (n) => String(n).padStart(2, '0');
  const year = d.getFullYear();
  const month = pad(d.getMonth() + 1);
  const day = pad(d.getDate());
  const hours = pad(d.getHours());
  const minutes = pad(d.getMinutes());
  return `${year}-${month}-${day}T${hours}:${minutes}`;
};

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

export const DonorListingsPage = () => {
  const { profile } = useAuth();

  // List State
  const [listings, setListings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);

  // Filter & Pagination
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [perPage] = useState(9);
  const [totalPages, setTotalPages] = useState(1);
  const [totalCount, setTotalCount] = useState(0);

  // Modal State
  // modalType: null | 'create' | 'edit' | 'details' | 'cancel'
  const [modalType, setModalType] = useState(null);
  const [selectedListing, setSelectedListing] = useState(null);
  const [submitting, setSubmitting] = useState(false);
  const [formErrors, setFormErrors] = useState({});

  // Form State (used for both Create & Edit)
  const [formData, setFormData] = useState({
    title: '',
    category: 'cooked_meals',
    total_quantity: '',
    unit: 'meals',
    prepared_at: '',
    expiry_time: '',
    pickup_deadline: '',
    pickup_address: '',
    storage_handling_instructions: '',
    image_url: '',
  });

  // Fetch listings from GET /api/food-listings/my-listings
  const fetchListings = useCallback(async () => {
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
      const res = await foodListingService.getMyListings(params);
      setListings(res.listings || []);
      setTotalPages(res.pages || 1);
      setTotalCount(res.total || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load food listings. Please check your network and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, perPage, statusFilter]);

  useEffect(() => {
    fetchListings();
  }, [fetchListings]);

  // Open Create Modal
  const openCreateModal = () => {
    const now = new Date();
    const preparedDefault = toDateTimeLocal(now.toISOString());
    // Default expiry 6 hours from now
    const expiryDefault = toDateTimeLocal(new Date(now.getTime() + 6 * 3600000).toISOString());
    // Default pickup deadline 4 hours from now
    const pickupDefault = toDateTimeLocal(new Date(now.getTime() + 4 * 3600000).toISOString());

    setFormData({
      title: '',
      category: 'cooked_meals',
      total_quantity: '',
      unit: 'meals',
      prepared_at: preparedDefault,
      expiry_time: expiryDefault,
      pickup_deadline: pickupDefault,
      pickup_address: profile?.address ? `${profile.address}, ${profile.city || ''}`.trim() : '',
      storage_handling_instructions: 'Keep warm or refrigerated. Consume before expiry time.',
      image_url: '',
    });
    setFormErrors({});
    setSelectedListing(null);
    setModalType('create');
  };

  // Open Edit Modal
  const openEditModal = (listing) => {
    setSelectedListing(listing);
    setFormData({
      title: listing.title || '',
      category: listing.category || 'cooked_meals',
      total_quantity: String(listing.total_quantity || ''),
      unit: listing.unit || 'meals',
      prepared_at: toDateTimeLocal(listing.prepared_at),
      expiry_time: toDateTimeLocal(listing.expiry_time),
      pickup_deadline: toDateTimeLocal(listing.pickup_deadline),
      pickup_address: listing.pickup_address || '',
      storage_handling_instructions: listing.storage_handling_instructions || '',
      image_url: listing.image_url || '',
    });
    setFormErrors({});
    setModalType('edit');
  };

  // Open Details Modal
  const openDetailsModal = (listing) => {
    setSelectedListing(listing);
    setModalType('details');
  };

  // Open Cancel Modal
  const openCancelModal = (listing) => {
    setSelectedListing(listing);
    setModalType('cancel');
  };

  // Close any modal
  const closeModal = () => {
    setModalType(null);
    setSelectedListing(null);
    setFormErrors({});
  };

  // Form input change handler
  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));
    if (formErrors[name]) {
      setFormErrors((prev) => ({ ...prev, [name]: null }));
    }
  };

  // Client-side date and field validation
  const validateForm = (isEdit = false) => {
    const errs = {};

    if (!formData.title.trim()) {
      errs.title = 'Title is required.';
    } else if (formData.title.trim().length < 3 || formData.title.trim().length > 255) {
      errs.title = 'Title must be between 3 and 255 characters.';
    }

    if (!formData.category) {
      errs.category = 'Please select a valid food category.';
    }

    const qty = parseFloat(formData.total_quantity);
    if (!formData.total_quantity || isNaN(qty) || qty <= 0) {
      errs.total_quantity = 'Quantity must be a number greater than 0.';
    } else if (isEdit && selectedListing) {
      const claimed = (selectedListing.total_quantity || 0) - (selectedListing.available_quantity || 0);
      if (qty < claimed) {
        errs.total_quantity = `Total quantity cannot be reduced below already claimed quantity (${claimed} ${selectedListing.unit}).`;
      }
    }

    if (!formData.unit) {
      errs.unit = 'Please select a unit of measurement.';
    }

    if (!formData.pickup_address.trim() || formData.pickup_address.trim().length < 3) {
      errs.pickup_address = 'Pickup address must be at least 3 characters.';
    }

    if (!formData.storage_handling_instructions.trim() || formData.storage_handling_instructions.trim().length < 3) {
      errs.storage_handling_instructions = 'Storage instructions must be at least 3 characters.';
    }

    if (formData.image_url && formData.image_url.trim().length > 500) {
      errs.image_url = 'Image URL cannot exceed 500 characters.';
    }

    // Datetime validation
    if (!formData.prepared_at) {
      errs.prepared_at = 'Preparation time is required.';
    }
    if (!formData.expiry_time) {
      errs.expiry_time = 'Expiry time is required.';
    }
    if (!formData.pickup_deadline) {
      errs.pickup_deadline = 'Pickup deadline is required.';
    }

    if (formData.prepared_at && formData.expiry_time) {
      const pTime = new Date(formData.prepared_at).getTime();
      const eTime = new Date(formData.expiry_time).getTime();
      if (eTime <= pTime) {
        errs.expiry_time = 'Expiry time must be later than preparation time.';
      }
    }

    if (formData.expiry_time && formData.pickup_deadline) {
      const eTime = new Date(formData.expiry_time).getTime();
      const dTime = new Date(formData.pickup_deadline).getTime();
      if (dTime > eTime) {
        errs.pickup_deadline = 'Pickup deadline cannot be later than expiry time.';
      }
    }

    if (formData.prepared_at && formData.pickup_deadline) {
      const pTime = new Date(formData.prepared_at).getTime();
      const dTime = new Date(formData.pickup_deadline).getTime();
      if (dTime < pTime) {
        errs.pickup_deadline = 'Pickup deadline cannot be earlier than preparation time.';
      }
    }

    return errs;
  };

  // Submit Create Listing
  const handleCreateSubmit = async (e) => {
    e.preventDefault();
    if (submitting) return;

    const validationErrors = validateForm(false);
    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    setFormErrors({});

    try {
      const payload = {
        title: formData.title.trim(),
        category: formData.category,
        total_quantity: parseFloat(formData.total_quantity),
        unit: formData.unit,
        prepared_at: new Date(formData.prepared_at).toISOString(),
        expiry_time: new Date(formData.expiry_time).toISOString(),
        pickup_deadline: new Date(formData.pickup_deadline).toISOString(),
        pickup_address: formData.pickup_address.trim(),
        storage_handling_instructions: formData.storage_handling_instructions.trim(),
      };
      if (formData.image_url && formData.image_url.trim()) {
        payload.image_url = formData.image_url.trim();
      }

      await foodListingService.createListing(payload);
      setSuccessMessage('Food listing published successfully! It is now available for NGO claims.');
      closeModal();
      fetchListings();
    } catch (err) {
      if (err.response?.data?.errors) {
        setFormErrors(err.response.data.errors);
      } else {
        setFormErrors({ general: err.response?.data?.message || 'Failed to create food listing.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Edit Listing
  const handleEditSubmit = async (e) => {
    e.preventDefault();
    if (submitting || !selectedListing) return;

    const validationErrors = validateForm(true);
    if (Object.keys(validationErrors).length > 0) {
      setFormErrors(validationErrors);
      return;
    }

    setSubmitting(true);
    setFormErrors({});

    try {
      const payload = {
        title: formData.title.trim(),
        category: formData.category,
        total_quantity: parseFloat(formData.total_quantity),
        unit: formData.unit,
        prepared_at: new Date(formData.prepared_at).toISOString(),
        expiry_time: new Date(formData.expiry_time).toISOString(),
        pickup_deadline: new Date(formData.pickup_deadline).toISOString(),
        pickup_address: formData.pickup_address.trim(),
        storage_handling_instructions: formData.storage_handling_instructions.trim(),
        image_url: formData.image_url.trim() || null,
      };

      await foodListingService.updateListing(selectedListing.id, payload);
      setSuccessMessage(`Listing #${selectedListing.id} updated successfully.`);
      closeModal();
      fetchListings();
    } catch (err) {
      if (err.response?.data?.errors) {
        setFormErrors(err.response.data.errors);
      } else {
        setFormErrors({ general: err.response?.data?.message || 'Failed to update food listing.' });
      }
    } finally {
      setSubmitting(false);
    }
  };

  // Submit Cancel Listing
  const handleCancelSubmit = async () => {
    if (submitting || !selectedListing) return;
    setSubmitting(true);

    try {
      await foodListingService.cancelListing(selectedListing.id);
      setSuccessMessage(`Listing #${selectedListing.id} has been cancelled.`);
      closeModal();
      fetchListings();
    } catch (err) {
      setFormErrors({ general: err.response?.data?.message || 'Failed to cancel food listing.' });
    } finally {
      setSubmitting(false);
    }
  };

  // Helper for Status Badge
  const getStatusBadge = (status) => {
    switch (status) {
      case 'available':
        return (
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
            Available
          </span>
        );
      case 'partially_claimed':
        return (
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-amber-100 text-amber-800 border border-amber-200">
            Partially Claimed
          </span>
        );
      case 'fully_claimed':
        return (
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-blue-100 text-blue-800 border border-blue-200">
            Fully Claimed
          </span>
        );
      case 'expired':
        return (
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-rose-100 text-rose-800 border border-rose-200">
            Expired
          </span>
        );
      case 'cancelled':
        return (
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            Cancelled
          </span>
        );
      default:
        return (
          <span className="text-xs font-bold px-2.5 py-1 rounded-full bg-slate-100 text-slate-700 border border-slate-200">
            {status}
          </span>
        );
    }
  };

  const getCategoryLabel = (cat) => {
    const item = FOOD_CATEGORIES.find((c) => c.value === cat);
    return item ? item.label : cat;
  };

  return (
    <div className="space-y-6">
      {/* Top Header Card */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              🍲 Food Listings
            </span>
            <span className="text-xs text-slate-400">Total: {totalCount}</span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-1">
            My Food Listings
          </h1>
          <p className="text-sm text-slate-500 mt-1">
            Manage surplus meals, track quantities, and update pickup deadlines for {profile?.organization_name || 'your establishment'}
          </p>
        </div>

        <button
          onClick={openCreateModal}
          className="px-5 py-3 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-all shadow-xs flex items-center justify-center gap-2 self-start sm:self-auto"
        >
          <span>+</span>
          <span>Publish New Listing</span>
        </button>
      </div>

      {/* Success Notification */}
      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-sm flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-base font-bold">✓</span>
            <span>{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="text-xs text-emerald-700 font-bold hover:underline"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Error Message */}
      {error && (
        <ErrorMessage
          message={error}
          onDismiss={() => setError(null)}
          action={
            <button onClick={fetchListings} className="text-xs font-bold underline ml-2">
              Retry
            </button>
          }
        />
      )}

      {/* Filter Tabs */}
      <div className="bg-white p-4 rounded-2xl border border-slate-200 shadow-xs flex flex-wrap items-center gap-2">
        <span className="text-xs font-bold text-slate-400 uppercase tracking-wider mr-2">
          Filter by Status:
        </span>
        {FOOD_STATUSES.map((st) => (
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

      {/* Listings Display */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200">
          <LoadingSpinner size="lg" />
          <p className="text-xs font-semibold text-slate-400 uppercase tracking-wider">
            Loading food listings...
          </p>
        </div>
      ) : listings.length === 0 ? (
        <EmptyState
          icon="📦"
          title={statusFilter ? `No ${statusFilter.replace('_', ' ')} Listings` : 'No Food Listings Published Yet'}
          description={
            statusFilter
              ? 'Try switching the filter to "All Statuses" or publish a new surplus meal package.'
              : 'Start contributing to zero food waste by listing your establishment\'s excess meals, bakery items, or raw ingredients.'
          }
          action={
            <button
              onClick={openCreateModal}
              className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs transition-colors shadow-xs"
            >
              + Create First Listing
            </button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6">
          {listings.map((item) => {
            const available = item.available_quantity || 0;
            const total = item.total_quantity || 0;
            const percentAvailable = total > 0 ? Math.round((available / total) * 100) : 0;
            const isEditable = !['cancelled', 'expired'].includes(item.status);
            const isCancellable = !['fully_claimed', 'cancelled', 'expired'].includes(item.status);

            return (
              <div
                key={item.id}
                className="bg-white rounded-3xl border border-slate-200 shadow-xs hover:shadow-md transition-all flex flex-col justify-between overflow-hidden"
              >
                {/* Card Header & Status */}
                <div className="p-6 space-y-3">
                  <div className="flex items-start justify-between gap-2">
                    <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                      {getCategoryLabel(item.category)}
                    </span>
                    {getStatusBadge(item.status)}
                  </div>

                  <h3 className="text-lg font-black text-slate-900 tracking-tight line-clamp-1">
                    {item.title}
                  </h3>

                  {/* Quantity & Progress Bar */}
                  <div className="space-y-1.5 pt-1">
                    <div className="flex items-center justify-between text-xs font-bold">
                      <span className="text-slate-600">Available:</span>
                      <span className="text-emerald-800">
                        {available} / {total} {item.unit}
                      </span>
                    </div>
                    <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${
                          percentAvailable > 50
                            ? 'bg-emerald-600'
                            : percentAvailable > 20
                            ? 'bg-amber-500'
                            : 'bg-rose-500'
                        }`}
                        style={{ width: `${percentAvailable}%` }}
                      />
                    </div>
                  </div>

                  {/* Timestamps Grid */}
                  <div className="pt-3 border-t border-slate-100 text-xs space-y-1 text-slate-600">
                    <div className="flex justify-between">
                      <span className="text-slate-400">Pickup Deadline:</span>
                      <span className="font-semibold text-slate-800">
                        {formatDisplayDate(item.pickup_deadline)}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-400">Expires At:</span>
                      <span className="font-semibold text-slate-800">
                        {formatDisplayDate(item.expiry_time)}
                      </span>
                    </div>
                  </div>
                </div>

                {/* Card Action Buttons */}
                <div className="p-4 bg-slate-50 border-t border-slate-100 flex items-center justify-between gap-2">
                  <button
                    onClick={() => openDetailsModal(item)}
                    className="px-3 py-1.5 text-xs font-bold text-slate-700 hover:text-slate-900 hover:bg-slate-200/60 rounded-lg transition-colors"
                  >
                    Details
                  </button>

                  <div className="flex items-center gap-1.5">
                    {isEditable && (
                      <button
                        onClick={() => openEditModal(item)}
                        className="px-3 py-1.5 text-xs font-bold text-emerald-800 hover:bg-emerald-100/60 rounded-lg transition-colors border border-emerald-200"
                      >
                        Edit
                      </button>
                    )}

                    {isCancellable && (
                      <button
                        onClick={() => openCancelModal(item)}
                        className="px-3 py-1.5 text-xs font-bold text-rose-700 hover:bg-rose-100/60 rounded-lg transition-colors border border-rose-200"
                      >
                        Cancel
                      </button>
                    )}
                  </div>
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
            Page {page} of {totalPages} ({totalCount} total listings)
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
      {/* MODAL 1: Create Food Listing                                              */}
      {/* ========================================================================= */}
      {modalType === 'create' && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-xl border border-slate-200 p-6 sm:p-8 space-y-6 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  New Surplus Listing
                </span>
                <h2 className="text-xl font-black text-slate-900">Publish Food Listing</h2>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {formErrors.general && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs">
                {formErrors.general}
              </div>
            )}

            <form onSubmit={handleCreateSubmit} noValidate className="space-y-4">
              {/* Title */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Food Item Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  placeholder="e.g. 50 Portions Veg Biryani & Salads"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    formErrors.title ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {formErrors.title && <p className="text-xs text-rose-600 mt-1">{formErrors.title}</p>}
              </div>

              {/* Category, Quantity, Unit */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-600 bg-white"
                  >
                    {FOOD_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Quantity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    name="total_quantity"
                    value={formData.total_quantity}
                    onChange={handleInputChange}
                    placeholder="e.g. 50"
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                      formErrors.total_quantity ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  {formErrors.total_quantity && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.total_quantity}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Unit <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="unit"
                    value={formData.unit}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-600 bg-white"
                  >
                    {FOOD_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              {/* Timestamps: Prepared At, Expiry Time, Pickup Deadline */}
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Prepared At <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    name="prepared_at"
                    value={formData.prepared_at}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      formErrors.prepared_at ? 'border-rose-400' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  {formErrors.prepared_at && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.prepared_at}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Pickup Deadline <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    name="pickup_deadline"
                    value={formData.pickup_deadline}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      formErrors.pickup_deadline ? 'border-rose-400' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  {formErrors.pickup_deadline && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.pickup_deadline}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Expiry Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    name="expiry_time"
                    value={formData.expiry_time}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      formErrors.expiry_time ? 'border-rose-400' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  {formErrors.expiry_time && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.expiry_time}</p>
                  )}
                </div>
              </div>

              {/* Pickup Address */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Physical Pickup Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="pickup_address"
                  value={formData.pickup_address}
                  onChange={handleInputChange}
                  placeholder="Kitchen / Facility address, Landmark, City"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    formErrors.pickup_address ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {formErrors.pickup_address && (
                  <p className="text-xs text-rose-600 mt-1">{formErrors.pickup_address}</p>
                )}
              </div>

              {/* Handling Instructions */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Storage & Handling Instructions <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows="2"
                  name="storage_handling_instructions"
                  value={formData.storage_handling_instructions}
                  onChange={handleInputChange}
                  placeholder="e.g. Refrigerate upon collection; contains dairy; reheat to 75°C before serving"
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    formErrors.storage_handling_instructions ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {formErrors.storage_handling_instructions && (
                  <p className="text-xs text-rose-600 mt-1">{formErrors.storage_handling_instructions}</p>
                )}
              </div>

              {/* Image URL (Optional) */}
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Food Photo URL (Optional)
                </label>
                <input
                  type="url"
                  name="image_url"
                  value={formData.image_url}
                  onChange={handleInputChange}
                  placeholder="https://example.com/photos/food.jpg"
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              {/* Action Buttons */}
              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <LoadingSpinner size="sm" color="white" />
                      <span>Publishing...</span>
                    </>
                  ) : (
                    'Publish Listing'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 2: Edit Food Listing                                                */}
      {/* ========================================================================= */}
      {modalType === 'edit' && selectedListing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-xl border border-slate-200 p-6 sm:p-8 space-y-6 my-8">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <div>
                <span className="text-xs font-bold uppercase tracking-wider text-emerald-800">
                  Edit Listing #{selectedListing.id}
                </span>
                <h2 className="text-xl font-black text-slate-900">Update Food Listing</h2>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {formErrors.general && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs">
                {formErrors.general}
              </div>
            )}

            <form onSubmit={handleEditSubmit} noValidate className="space-y-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Food Item Title <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="title"
                  value={formData.title}
                  onChange={handleInputChange}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    formErrors.title ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {formErrors.title && <p className="text-xs text-rose-600 mt-1">{formErrors.title}</p>}
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Category <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="category"
                    value={formData.category}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-600 bg-white"
                  >
                    {FOOD_CATEGORIES.map((c) => (
                      <option key={c.value} value={c.value}>
                        {c.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Total Quantity <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="number"
                    step="any"
                    name="total_quantity"
                    value={formData.total_quantity}
                    onChange={handleInputChange}
                    className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                      formErrors.total_quantity ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  {formErrors.total_quantity && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.total_quantity}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Unit <span className="text-rose-500">*</span>
                  </label>
                  <select
                    name="unit"
                    value={formData.unit}
                    onChange={handleInputChange}
                    className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-600 bg-white"
                  >
                    {FOOD_UNITS.map((u) => (
                      <option key={u.value} value={u.value}>
                        {u.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Prepared At <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    name="prepared_at"
                    value={formData.prepared_at}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      formErrors.prepared_at ? 'border-rose-400' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  {formErrors.prepared_at && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.prepared_at}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Pickup Deadline <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    name="pickup_deadline"
                    value={formData.pickup_deadline}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      formErrors.pickup_deadline ? 'border-rose-400' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  {formErrors.pickup_deadline && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.pickup_deadline}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                    Expiry Time <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="datetime-local"
                    name="expiry_time"
                    value={formData.expiry_time}
                    onChange={handleInputChange}
                    className={`w-full px-3 py-2 rounded-xl border text-xs focus:outline-none ${
                      formErrors.expiry_time ? 'border-rose-400' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  {formErrors.expiry_time && (
                    <p className="text-xs text-rose-600 mt-1">{formErrors.expiry_time}</p>
                  )}
                </div>
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Pickup Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="pickup_address"
                  value={formData.pickup_address}
                  onChange={handleInputChange}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    formErrors.pickup_address ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {formErrors.pickup_address && (
                  <p className="text-xs text-rose-600 mt-1">{formErrors.pickup_address}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Storage Instructions <span className="text-rose-500">*</span>
                </label>
                <textarea
                  rows="2"
                  name="storage_handling_instructions"
                  value={formData.storage_handling_instructions}
                  onChange={handleInputChange}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    formErrors.storage_handling_instructions ? 'border-rose-400 bg-rose-50/20' : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {formErrors.storage_handling_instructions && (
                  <p className="text-xs text-rose-600 mt-1">{formErrors.storage_handling_instructions}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Image URL (Optional)
                </label>
                <input
                  type="url"
                  name="image_url"
                  value={formData.image_url}
                  onChange={handleInputChange}
                  className="w-full px-3.5 py-2 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-100">
                <button
                  type="button"
                  onClick={closeModal}
                  disabled={submitting}
                  className="px-5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={submitting}
                  className="px-6 py-2.5 rounded-xl bg-emerald-700 hover:bg-emerald-800 text-white text-xs font-bold transition-all shadow-xs flex items-center gap-2 disabled:opacity-60"
                >
                  {submitting ? (
                    <>
                      <LoadingSpinner size="sm" color="white" />
                      <span>Saving...</span>
                    </>
                  ) : (
                    'Save Changes'
                  )}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}

      {/* ========================================================================= */}
      {/* MODAL 3: Listing Details View                                             */}
      {/* ========================================================================= */}
      {modalType === 'details' && selectedListing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-xl rounded-3xl shadow-xl border border-slate-200 p-6 sm:p-8 space-y-6 my-8">
            <div className="flex items-start justify-between pb-3 border-b border-slate-100">
              <div>
                <div className="flex items-center gap-2 mb-1">
                  <span className="text-[11px] font-bold uppercase tracking-wider px-2 py-0.5 rounded-md bg-slate-100 text-slate-600">
                    {getCategoryLabel(selectedListing.category)}
                  </span>
                  {getStatusBadge(selectedListing.status)}
                </div>
                <h2 className="text-xl font-black text-slate-900">{selectedListing.title}</h2>
              </div>
              <button
                onClick={closeModal}
                className="text-slate-400 hover:text-slate-600 text-lg font-bold p-1"
              >
                ✕
              </button>
            </div>

            {selectedListing.image_url && (
              <div className="rounded-2xl overflow-hidden max-h-48 w-full bg-slate-100 border border-slate-200">
                <img
                  src={selectedListing.image_url}
                  alt={selectedListing.title}
                  className="w-full h-full object-cover"
                  onError={(e) => {
                    e.currentTarget.style.display = 'none';
                  }}
                />
              </div>
            )}

            <div className="grid grid-cols-2 gap-4 text-xs">
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-slate-400 block mb-0.5">Available Quantity</span>
                <span className="text-base font-black text-emerald-800">
                  {selectedListing.available_quantity} {selectedListing.unit}
                </span>
              </div>
              <div className="p-3.5 bg-slate-50 rounded-2xl border border-slate-100">
                <span className="text-slate-400 block mb-0.5">Total Quantity Listed</span>
                <span className="text-base font-black text-slate-800">
                  {selectedListing.total_quantity} {selectedListing.unit}
                </span>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-2">
              <span className="font-bold text-slate-700 uppercase tracking-wider block">
                Pickup Logistics & Timing
              </span>
              <div className="flex justify-between">
                <span className="text-slate-500">Prepared At:</span>
                <span className="font-semibold text-slate-800">
                  {formatDisplayDate(selectedListing.prepared_at)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Pickup Deadline:</span>
                <span className="font-semibold text-amber-800">
                  {formatDisplayDate(selectedListing.pickup_deadline)}
                </span>
              </div>
              <div className="flex justify-between">
                <span className="text-slate-500">Expiry Time:</span>
                <span className="font-semibold text-rose-800">
                  {formatDisplayDate(selectedListing.expiry_time)}
                </span>
              </div>
              <div className="pt-2 border-t border-slate-200">
                <span className="text-slate-500 block mb-0.5">Pickup Address:</span>
                <span className="font-semibold text-slate-800 block">
                  {selectedListing.pickup_address}
                </span>
              </div>
            </div>

            <div className="p-4 bg-slate-50 rounded-2xl border border-slate-100 text-xs space-y-1">
              <span className="font-bold text-slate-700 uppercase tracking-wider block">
                Handling & Safety Instructions
              </span>
              <p className="text-slate-600 leading-relaxed">
                {selectedListing.storage_handling_instructions}
              </p>
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-100">
              <span>Published: {formatDisplayDate(selectedListing.created_at)}</span>
              <span>Updated: {formatDisplayDate(selectedListing.updated_at)}</span>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2">
              {!['cancelled', 'expired'].includes(selectedListing.status) && (
                <button
                  onClick={() => {
                    closeModal();
                    openEditModal(selectedListing);
                  }}
                  className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs transition-colors"
                >
                  Edit Listing
                </button>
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
      {/* MODAL 4: Cancel Listing Confirmation                                      */}
      {/* ========================================================================= */}
      {modalType === 'cancel' && selectedListing && (
        <div className="fixed inset-0 z-50 bg-slate-900/50 backdrop-blur-xs flex items-center justify-center p-4 overflow-y-auto">
          <div className="bg-white w-full max-w-md rounded-3xl shadow-xl border border-rose-200 p-6 sm:p-8 space-y-5 text-center my-8">
            <div className="w-14 h-14 rounded-2xl bg-rose-50 text-rose-600 flex items-center justify-center text-3xl mx-auto border border-rose-200">
              ⚠️
            </div>

            <div className="space-y-2">
              <h2 className="text-xl font-black text-slate-900 tracking-tight">
                Cancel Food Listing?
              </h2>
              <p className="text-xs text-slate-600 leading-relaxed">
                Are you sure you want to cancel{' '}
                <strong className="text-slate-900">"{selectedListing.title}"</strong>?
              </p>
            </div>

            <div className="p-3 bg-amber-50 rounded-xl border border-amber-200 text-xs text-amber-800 text-left">
              <strong>Notice:</strong> Cancelling this listing will withdraw all remaining unreserved portions ({selectedListing.available_quantity} {selectedListing.unit}) from public NGO discovery. This action cannot be reversed.
            </div>

            {formErrors.general && (
              <div className="p-3 bg-rose-50 border border-rose-200 rounded-xl text-rose-800 text-xs">
                {formErrors.general}
              </div>
            )}

            <div className="flex items-center justify-center gap-3 pt-2">
              <button
                type="button"
                onClick={closeModal}
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl border border-slate-200 bg-slate-100 hover:bg-slate-200 text-slate-700 text-xs font-bold transition-colors"
              >
                Keep Listing
              </button>
              <button
                type="button"
                onClick={handleCancelSubmit}
                disabled={submitting}
                className="flex-1 py-2.5 rounded-xl bg-rose-600 hover:bg-rose-700 text-white text-xs font-bold transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {submitting ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Cancelling...</span>
                  </>
                ) : (
                  'Yes, Cancel Listing'
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default DonorListingsPage;
