import React, { useState, useEffect, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import donorService from '../../services/donorService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';

const VALID_ORG_TYPES = [
  { value: 'restaurant', label: 'Restaurant / Eatery' },
  { value: 'hotel', label: 'Hotel / Hospitality' },
  { value: 'bakery', label: 'Bakery / Confectionery' },
  { value: 'banquet', label: 'Banquet Hall / Event Center' },
  { value: 'caterer', label: 'Catering Service' },
  { value: 'supermarket', label: 'Supermarket / Grocery Store' },
  { value: 'individual', label: 'Individual Food Donor' },
  { value: 'other', label: 'Other Commercial Food Business' },
];

export const DonorProfilePage = () => {
  const { refreshUser } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  // Server-fetched profile state
  const [profileData, setProfileData] = useState(null);

  // Editable form state
  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    organization_name: '',
    org_type: 'restaurant',
    contact_person: '',
    organization_phone: '',
    address: '',
    city: '',
    pincode: '',
    fssai_license_no: '',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});

  // Fetch live profile from GET /api/donor/profile
  const loadProfile = useCallback(async () => {
    setLoading(true);
    setServerError(null);
    try {
      const res = await donorService.getProfile();
      const p = res.profile || res.data || {};
      setProfileData(p);
      setFormData({
        full_name: p.full_name || '',
        phone: p.phone || '',
        organization_name: p.organization_name || '',
        org_type: p.org_type || 'restaurant',
        contact_person: p.contact_person || '',
        organization_phone: p.organization_phone || p.phone || '',
        address: p.address || '',
        city: p.city || '',
        pincode: p.pincode || '',
        fssai_license_no: p.fssai_license_no || '',
      });
    } catch (err) {
      setServerError(
        err.response?.data?.message || 'Failed to load donor profile. Please retry.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  const validateField = (name, value) => {
    let err = null;
    switch (name) {
      case 'organization_name':
        if (!value.trim()) err = 'Organization name is required.';
        else if (value.trim().length < 2 || value.trim().length > 255)
          err = 'Organization name must be between 2 and 255 characters.';
        break;
      case 'org_type':
        if (!value) err = 'Please select an organization type.';
        break;
      case 'contact_person':
        if (!value.trim()) err = 'Contact person name is required.';
        else if (value.trim().length < 2 || value.trim().length > 150)
          err = 'Contact person must be between 2 and 150 characters.';
        break;
      case 'full_name':
        if (value && value.trim().length > 150)
          err = 'Full name cannot exceed 150 characters.';
        break;
      case 'phone':
        if (!value.trim()) err = 'User contact phone is required.';
        else if (value.trim().length < 5 || value.trim().length > 20)
          err = 'Phone must be between 5 and 20 characters.';
        break;
      case 'organization_phone':
        if (!value.trim()) err = 'Organization phone is required.';
        else if (value.trim().length < 5 || value.trim().length > 20)
          err = 'Organization phone must be between 5 and 20 characters.';
        break;
      case 'address':
        if (!value.trim()) err = 'Pickup address is required.';
        else if (value.trim().length < 3) err = 'Address must be at least 3 characters.';
        break;
      case 'city':
        if (!value.trim()) err = 'City is required.';
        else if (value.trim().length < 2 || value.trim().length > 100)
          err = 'City must be between 2 and 100 characters.';
        break;
      case 'pincode':
        if (!value.trim()) err = 'Pincode is required.';
        else if (value.trim().length < 3 || value.trim().length > 20)
          err = 'Pincode must be between 3 and 20 characters.';
        break;
      case 'fssai_license_no':
        if (value && value.trim().length > 100)
          err = 'FSSAI License cannot exceed 100 characters.';
        break;
      default:
        break;
    }
    return err;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (serverError) setServerError(null);
    if (successMessage) setSuccessMessage(null);

    if (touched[name]) {
      const err = validateField(name, value);
      setFieldErrors((prev) => ({ ...prev, [name]: err }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const err = validateField(name, value);
    setFieldErrors((prev) => ({ ...prev, [name]: err }));
  };

  const handleCancel = () => {
    if (profileData) {
      setFormData({
        full_name: profileData.full_name || '',
        phone: profileData.phone || '',
        organization_name: profileData.organization_name || '',
        org_type: profileData.org_type || 'restaurant',
        contact_person: profileData.contact_person || '',
        organization_phone: profileData.organization_phone || profileData.phone || '',
        address: profileData.address || '',
        city: profileData.city || '',
        pincode: profileData.pincode || '',
        fssai_license_no: profileData.fssai_license_no || '',
      });
    }
    setFieldErrors({});
    setTouched({});
    setServerError(null);
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (saving) return;

    // Validate all updatable fields
    const errors = {};
    const keys = [
      'organization_name',
      'org_type',
      'contact_person',
      'phone',
      'organization_phone',
      'address',
      'city',
      'pincode',
    ];

    keys.forEach((k) => {
      const err = validateField(k, formData[k]);
      if (err) errors[k] = err;
    });

    const allTouched = keys.reduce((acc, k) => ({ ...acc, [k]: true }), {});
    setTouched(allTouched);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setServerError('Please fix the highlighted field errors before saving.');
      return;
    }

    setSaving(true);
    setServerError(null);
    setSuccessMessage(null);

    try {
      const payload = {
        organization_name: formData.organization_name.trim(),
        org_type: formData.org_type,
        contact_person: formData.contact_person.trim(),
        full_name: formData.full_name.trim() || formData.contact_person.trim(),
        phone: formData.phone.trim(),
        organization_phone: formData.organization_phone.trim(),
        address: formData.address.trim(),
        city: formData.city.trim(),
        pincode: formData.pincode.trim(),
        fssai_license_no: formData.fssai_license_no.trim() || null,
      };

      const res = await donorService.updateProfile(payload);
      const updated = res.profile || res.data;
      setProfileData(updated);
      setSuccessMessage('Donor organization profile updated successfully!');
      setIsEditing(false);

      // Refresh global auth user/profile so Navbar & Sidebar immediately reflect changes
      if (refreshUser) {
        await refreshUser();
      }
    } catch (err) {
      let msg = 'Failed to update profile. Please verify your details.';
      if (err.response?.data?.message) {
        msg = err.response.data.message;
      }
      if (err.response?.data?.errors) {
        const backendErrors = err.response.data.errors;
        const errList = Object.entries(backendErrors)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
          .join('; ');
        msg = `${msg} (${errList})`;
        setFieldErrors(backendErrors);
      }
      setServerError(msg);
    } finally {
      setSaving(false);
    }
  };

  const getOrgTypeLabel = (type) => {
    const found = VALID_ORG_TYPES.find((t) => t.value === type);
    return found ? found.label : type;
  };

  if (loading) {
    return (
      <div className="py-24 flex flex-col items-center justify-center space-y-4">
        <LoadingSpinner size="lg" />
        <p className="text-xs font-semibold text-slate-500 uppercase tracking-wider">
          Loading Donor Profile...
        </p>
      </div>
    );
  }

  return (
    <div className="space-y-8 max-w-5xl mx-auto">
      {/* Header Bar */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200 shadow-xs flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div className="space-y-1">
          <div className="flex items-center gap-2">
            <span className="text-xs font-bold uppercase tracking-wider text-emerald-800 bg-emerald-50 px-2.5 py-0.5 rounded-full border border-emerald-200">
              🏢 Profile Management
            </span>
            <span className="text-xs font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200">
              {profileData?.status?.toUpperCase() || 'VERIFIED'}
            </span>
          </div>
          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
            {profileData?.organization_name || 'Donor Profile'}
          </h1>
          <p className="text-xs text-slate-500">
            Registered food business credentials, pickup address, and authorized contact information
          </p>
        </div>

        <div>
          {!isEditing ? (
            <button
              type="button"
              onClick={() => {
                setIsEditing(true);
                setSuccessMessage(null);
                setServerError(null);
              }}
              className="px-5 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs sm:text-sm transition-all shadow-xs flex items-center gap-1.5"
            >
              <span>✏️</span>
              <span>Edit Profile Details</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={handleCancel}
              className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs sm:text-sm transition-all"
            >
              Cancel Editing
            </button>
          )}
        </div>
      </div>

      {/* Alerts */}
      {successMessage && (
        <div className="p-4 bg-emerald-50 border border-emerald-200 rounded-2xl text-emerald-900 text-xs sm:text-sm flex items-center justify-between">
          <div className="flex items-center gap-2 font-medium">
            <span className="text-base">✓</span>
            <span>{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold text-xs"
          >
            ✕
          </button>
        </div>
      )}

      {serverError && (
        <ErrorMessage message={serverError} onDismiss={() => setServerError(null)} />
      )}

      {/* View Mode vs Edit Mode */}
      {!isEditing ? (
        /* ================= View Profile Mode ================= */
        <div className="space-y-6">
          {/* Card 1: Business Overview */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 pb-2 border-b border-slate-100">
              1. Organization & Business Identity
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 text-sm">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Organization Name
                </span>
                <span className="font-bold text-slate-900 text-base">
                  {profileData?.organization_name || 'N/A'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Establishment Type
                </span>
                <span className="font-bold text-slate-900 text-base">
                  {getOrgTypeLabel(profileData?.org_type)}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  FSSAI Food License
                </span>
                <span className="font-mono font-bold text-emerald-800 text-base">
                  {profileData?.fssai_license_no || 'Not Provided'}
                </span>
              </div>
            </div>
          </div>

          {/* Card 2: Contact Information */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 pb-2 border-b border-slate-100">
              2. Authorized Contact Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 md:grid-cols-3 gap-6 text-sm">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Contact Person
                </span>
                <span className="font-bold text-slate-900">
                  {profileData?.contact_person || 'N/A'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Account Full Name
                </span>
                <span className="font-bold text-slate-900">
                  {profileData?.full_name || profileData?.contact_person || 'N/A'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Official Account Email
                </span>
                <span className="font-mono text-slate-800">
                  {profileData?.email || 'N/A'}
                </span>
                <span className="text-[10px] text-slate-400 block mt-1">(Protected / Non-editable)</span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  User Phone
                </span>
                <span className="font-medium text-slate-900">
                  {profileData?.phone || 'N/A'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Organization Phone
                </span>
                <span className="font-medium text-slate-900">
                  {profileData?.organization_phone || profileData?.phone || 'N/A'}
                </span>
              </div>
            </div>
          </div>

          {/* Card 3: Logistics & Pickup Address */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 pb-2 border-b border-slate-100">
              3. Pickup Logistics & Location
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6 text-sm">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100 sm:col-span-2">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Pickup Street Address
                </span>
                <span className="font-bold text-slate-900 text-base">
                  {profileData?.address || 'N/A'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-[11px] font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  City & Pincode
                </span>
                <span className="font-bold text-slate-900 text-base">
                  {profileData?.city || 'N/A'} - {profileData?.pincode || 'N/A'}
                </span>
              </div>
            </div>
          </div>

          {/* Card 4: System Timestamps */}
          <div className="p-4 rounded-2xl bg-slate-100/60 border border-slate-200 text-xs text-slate-500 flex flex-col sm:flex-row justify-between gap-2">
            <span>
              Account Registered:{' '}
              <strong className="text-slate-700">
                {profileData?.created_at ? new Date(profileData.created_at).toLocaleString() : 'N/A'}
              </strong>
            </span>
            <span>
              Last Updated:{' '}
              <strong className="text-slate-700">
                {profileData?.updated_at ? new Date(profileData.updated_at).toLocaleString() : 'N/A'}
              </strong>
            </span>
          </div>
        </div>
      ) : (
        /* ================= Edit Profile Form Mode ================= */
        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Section 1: Business Identity */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 pb-2 border-b border-slate-100">
              1. Organization & Business Identity
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Organization / Brand Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="organization_name"
                  value={formData.organization_name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={saving}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.organization_name
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.organization_name && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.organization_name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Establishment Type <span className="text-rose-500">*</span>
                </label>
                <select
                  name="org_type"
                  value={formData.org_type}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={saving}
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-600 focus:outline-none bg-white"
                >
                  {VALID_ORG_TYPES.map((t) => (
                    <option key={t.value} value={t.value}>
                      {t.label}
                    </option>
                  ))}
                </select>
                {fieldErrors.org_type && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.org_type}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  FSSAI License Number (Optional)
                </label>
                <input
                  type="text"
                  name="fssai_license_no"
                  value={formData.fssai_license_no}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="14-digit FSSAI Number"
                  disabled={saving}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.fssai_license_no
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.fssai_license_no && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.fssai_license_no}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Contact Person Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="contact_person"
                  value={formData.contact_person}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={saving}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.contact_person
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.contact_person && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.contact_person}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Contact Details */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 pb-2 border-b border-slate-100">
              2. Contact Information
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Full Name
                </label>
                <input
                  type="text"
                  name="full_name"
                  value={formData.full_name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={saving}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.full_name
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.full_name && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.full_name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Account Email Address
                </label>
                <input
                  type="email"
                  value={profileData?.email || ''}
                  disabled
                  className="w-full px-3.5 py-2.5 rounded-xl border border-slate-200 bg-slate-100 text-slate-500 text-sm font-mono cursor-not-allowed"
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Email address cannot be modified online for security reasons.
                </p>
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Contact Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  name="phone"
                  value={formData.phone}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={saving}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.phone
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.phone && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.phone}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Organization Phone <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  name="organization_phone"
                  value={formData.organization_phone}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={saving}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.organization_phone
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.organization_phone && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.organization_phone}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Physical Pickup Address */}
          <div className="bg-white rounded-3xl border border-slate-200 p-6 sm:p-8 shadow-xs space-y-4">
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 pb-2 border-b border-slate-100">
              3. Pickup Logistics & Address
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Street / Facility Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="address"
                value={formData.address}
                onChange={handleChange}
                onBlur={handleBlur}
                disabled={saving}
                className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                  fieldErrors.address
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                }`}
              />
              {fieldErrors.address && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.address}</p>
              )}
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  City <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="city"
                  value={formData.city}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={saving}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.city
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.city && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.city}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Pincode <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="pincode"
                  value={formData.pincode}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={saving}
                  className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.pincode
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.pincode && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.pincode}</p>
                )}
              </div>
            </div>
          </div>

          {/* Form Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={handleCancel}
              disabled={saving}
              className="px-5 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs sm:text-sm transition-colors"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs sm:text-sm transition-all shadow-xs flex items-center gap-2 disabled:opacity-60"
            >
              {saving ? (
                <>
                  <LoadingSpinner size="sm" color="white" />
                  <span>Saving Changes...</span>
                </>
              ) : (
                'Save Profile Updates'
              )}
            </button>
          </div>
        </form>
      )}
    </div>
  );
};

export default DonorProfilePage;
