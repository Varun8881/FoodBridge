import React, { useState, useEffect, useCallback } from 'react';
import useAuth from '../../hooks/useAuth';
import ngoService from '../../services/ngoService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';

export const NgoProfilePage = () => {
  const { user: authUser, refreshUser } = useAuth();

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [successMessage, setSuccessMessage] = useState(null);
  const [isEditing, setIsEditing] = useState(false);

  // Server-fetched profile state
  const [profileData, setProfileData] = useState(null);

  // Form state for edit mode
  const [formData, setFormData] = useState({
    full_name: '',
    phone: '',
    ngo_name: '',
    registration_number: '',
    contact_person: '',
    organization_phone: '',
    operational_address: '',
    city: '',
    pincode: '',
    beneficiary_capacity: '',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});

  // Fetch live profile from GET /api/ngo/profile
  const loadProfile = useCallback(async () => {
    setLoading(true);
    setServerError(null);
    try {
      const res = await ngoService.getProfile();
      const p = res.profile || res.data || {};
      setProfileData(p);
      setFormData({
        full_name: p.full_name || '',
        phone: p.phone || '',
        ngo_name: p.ngo_name || '',
        registration_number: p.registration_number || '',
        contact_person: p.contact_person || '',
        organization_phone: p.organization_phone || p.phone || '',
        operational_address: p.operational_address || '',
        city: p.city || '',
        pincode: p.pincode || '',
        beneficiary_capacity: p.beneficiary_capacity ? String(p.beneficiary_capacity) : '',
      });
    } catch (err) {
      setServerError(
        err.response?.data?.message || 'Failed to load NGO profile. Please retry.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadProfile();
  }, [loadProfile]);

  // Validation according to backend schemas
  const validateField = (name, value) => {
    let err = null;
    const strVal = typeof value === 'string' ? value.trim() : String(value || '');

    switch (name) {
      case 'ngo_name':
        if (!strVal) err = 'Organization / NGO name is required.';
        else if (strVal.length < 2 || strVal.length > 255)
          err = 'NGO name must be between 2 and 255 characters.';
        break;
      case 'registration_number':
        if (!strVal) err = 'Registration number is required.';
        else if (strVal.length < 2 || strVal.length > 100)
          err = 'Registration number must be between 2 and 100 characters.';
        break;
      case 'contact_person':
        if (!strVal) err = 'Contact person name is required.';
        else if (strVal.length < 2 || strVal.length > 150)
          err = 'Contact person must be between 2 and 150 characters.';
        break;
      case 'full_name':
        if (strVal && (strVal.length < 1 || strVal.length > 150))
          err = 'Full name must be between 1 and 150 characters.';
        break;
      case 'phone':
        if (strVal && (strVal.length < 5 || strVal.length > 20))
          err = 'User phone must be between 5 and 20 characters.';
        break;
      case 'organization_phone':
        if (strVal && (strVal.length < 5 || strVal.length > 20))
          err = 'Organization phone must be between 5 and 20 characters.';
        break;
      case 'operational_address':
        if (strVal && strVal.length < 3)
          err = 'Operational address must be at least 3 characters.';
        break;
      case 'city':
        if (strVal && (strVal.length < 2 || strVal.length > 100))
          err = 'City must be between 2 and 100 characters.';
        break;
      case 'pincode':
        if (strVal && (strVal.length < 3 || strVal.length > 20))
          err = 'Pincode must be between 3 and 20 characters.';
        break;
      case 'beneficiary_capacity':
        if (strVal) {
          const num = parseInt(strVal, 10);
          if (isNaN(num) || num <= 0) {
            err = 'Beneficiary capacity must be a positive number.';
          }
        }
        break;
      default:
        break;
    }
    return err;
  };

  const handleInputChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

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

  const handleCancelEdit = () => {
    if (profileData) {
      setFormData({
        full_name: profileData.full_name || '',
        phone: profileData.phone || '',
        ngo_name: profileData.ngo_name || '',
        registration_number: profileData.registration_number || '',
        contact_person: profileData.contact_person || '',
        organization_phone: profileData.organization_phone || profileData.phone || '',
        operational_address: profileData.operational_address || '',
        city: profileData.city || '',
        pincode: profileData.pincode || '',
        beneficiary_capacity: profileData.beneficiary_capacity ? String(profileData.beneficiary_capacity) : '',
      });
    }
    setFieldErrors({});
    setTouched({});
    setServerError(null);
    setIsEditing(false);
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setServerError(null);
    setSuccessMessage(null);

    // Validate all fields
    const errors = {};
    const touchedAll = {};
    for (const [key, val] of Object.entries(formData)) {
      touchedAll[key] = true;
      const err = validateField(key, val);
      if (err) errors[key] = err;
    }

    setTouched(touchedAll);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setServerError('Please fix the validation errors before saving.');
      return;
    }

    setSaving(true);
    try {
      const payload = {
        full_name: formData.full_name,
        phone: formData.phone,
        ngo_name: formData.ngo_name,
        registration_number: formData.registration_number,
        contact_person: formData.contact_person,
        organization_phone: formData.organization_phone,
        operational_address: formData.operational_address,
        city: formData.city,
        pincode: formData.pincode,
        beneficiary_capacity: formData.beneficiary_capacity
          ? parseInt(formData.beneficiary_capacity, 10)
          : undefined,
      };

      const res = await ngoService.updateProfile(payload);
      const updated = res.profile || res.data;
      setProfileData(updated);
      setSuccessMessage('NGO profile updated successfully.');
      setIsEditing(false);

      // Refresh global user state in AuthContext
      if (refreshUser) {
        await refreshUser();
      }
    } catch (err) {
      if (err.response?.data?.errors) {
        setFieldErrors(err.response.data.errors);
      }
      setServerError(
        err.response?.data?.message ||
          'Failed to update NGO profile. Please review the form.'
      );
    } finally {
      setSaving(false);
    }
  };

  if (loading) {
    return (
      <div className="py-20 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200">
        <LoadingSpinner size="lg" color="emerald" />
        <p className="text-sm font-medium text-slate-500">Loading NGO profile details...</p>
      </div>
    );
  }

  if (serverError && !profileData) {
    return (
      <div className="p-6 bg-white rounded-3xl border border-slate-200 shadow-xs">
        <ErrorMessage message={serverError} retry={loadProfile} />
      </div>
    );
  }

  const userStatus = profileData?.status || authUser?.status || 'pending';

  return (
    <div className="space-y-6 max-w-5xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
        <div>
          <div className="flex items-center gap-3">
            <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight">
              NGO Organization Profile
            </h1>
            <span
              className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold capitalize border ${
                userStatus === 'verified'
                  ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                  : 'bg-amber-50 text-amber-800 border-amber-200'
              }`}
            >
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  userStatus === 'verified' ? 'bg-emerald-500' : 'bg-amber-500'
                }`}
              />
              {userStatus}
            </span>
          </div>
          <p className="text-sm text-slate-500 mt-1 max-w-xl leading-relaxed">
            Manage your registered non-profit credentials, official contacts, and operational reach for surplus food collection.
          </p>
        </div>

        {!isEditing ? (
          <button
            onClick={() => {
              setIsEditing(true);
              setServerError(null);
              setSuccessMessage(null);
            }}
            className="inline-flex items-center gap-2 px-5 py-2.5 rounded-xl bg-slate-900 text-white hover:bg-slate-800 text-xs sm:text-sm font-bold shadow-xs transition-colors self-start sm:self-auto"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path
                strokeLinecap="round"
                strokeLinejoin="round"
                strokeWidth={2}
                d="M15.232 5.232l3.536 3.536m-2.036-5.036a2.5 2.5 0 113.536 3.536L6.5 21.036H3v-3.572L16.732 3.732z"
              />
            </svg>
            Edit Profile
          </button>
        ) : (
          <button
            onClick={handleCancelEdit}
            disabled={saving}
            className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50 text-xs sm:text-sm font-semibold transition-colors disabled:opacity-50"
          >
            Cancel Editing
          </button>
        )}
      </div>

      {/* Success Notification Alert */}
      {successMessage && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start justify-between gap-3 shadow-xs">
          <div className="flex items-center gap-2.5">
            <svg className="w-5 h-5 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="font-semibold">{successMessage}</span>
          </div>
          <button
            onClick={() => setSuccessMessage(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Global Server Error Alert */}
      {serverError && (
        <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm flex items-start justify-between gap-3 shadow-xs">
          <span>{serverError}</span>
          <button
            onClick={() => setServerError(null)}
            className="text-rose-700 hover:text-rose-900 font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* ======================================================== */}
      {/* MODE 1: VIEW PROFILE                                     */}
      {/* ======================================================== */}
      {!isEditing ? (
        <div className="space-y-6">
          {/* Section A: Organization Credentials */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-4">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                <span>🏢</span> Organization Credentials
              </h3>
              <span className="text-xs font-semibold px-2.5 py-1 rounded-lg bg-blue-50 text-blue-800">
                Registered Non-Profit
              </span>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Organization Name
                </span>
                <span className="text-base font-black text-slate-800">
                  {profileData?.ngo_name || 'Not provided'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Registration Number
                </span>
                <span className="text-base font-mono font-bold text-slate-800">
                  {profileData?.registration_number || 'Not provided'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Beneficiary Capacity
                </span>
                <span className="text-base font-black text-emerald-700">
                  {profileData?.beneficiary_capacity
                    ? `${profileData.beneficiary_capacity} People`
                    : 'Not specified'}
                </span>
              </div>
            </div>
          </div>

          {/* Section B: Contact & Official Personnel */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <span>👤</span> Contact & Communication
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Primary Contact Person
                </span>
                <span className="text-sm font-bold text-slate-800">
                  {profileData?.contact_person || 'Not provided'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Organization Phone
                </span>
                <span className="text-sm font-semibold text-slate-800">
                  {profileData?.organization_phone || profileData?.phone || 'Not provided'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Representative Full Name
                </span>
                <span className="text-sm font-semibold text-slate-800">
                  {profileData?.full_name || 'Not provided'}
                </span>
              </div>
            </div>
          </div>

          {/* Section C: Location & Operational Reach */}
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-4">
            <h3 className="text-base font-bold text-slate-900 border-b border-slate-100 pb-3 flex items-center gap-2">
              <span>📍</span> Operational Address & Reach
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <div className="md:col-span-2 p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  Operational Address
                </span>
                <span className="text-sm text-slate-800 whitespace-pre-line font-medium">
                  {profileData?.operational_address || 'Not provided'}
                </span>
              </div>

              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-100">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400 block mb-1">
                  City & Pincode
                </span>
                <span className="text-sm font-bold text-slate-800">
                  {profileData?.city || 'City'}
                  {profileData?.pincode ? ` - ${profileData.pincode}` : ''}
                </span>
              </div>
            </div>
          </div>

          {/* Section D: Protected Account Details (Read-only notice) */}
          <div className="p-5 rounded-2xl bg-slate-100/70 border border-slate-200 text-xs text-slate-600 space-y-2">
            <div className="flex items-center gap-2 font-bold text-slate-700">
              <svg className="w-4 h-4 text-slate-500" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  strokeWidth={2}
                  d="M12 15v2m-6 4h12a2 2 0 002-2v-6a2 2 0 00-2-2H6a2 2 0 00-2 2v6a2 2 0 002 2zm10-10V7a4 4 0 00-8 0v4h8z"
                />
              </svg>
              Protected Account Metadata
            </div>
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
              <div>
                <span className="text-slate-400 block">Registered Email</span>
                <span className="font-semibold text-slate-800">{profileData?.email || 'N/A'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">User Role</span>
                <span className="font-semibold text-slate-800 uppercase">{profileData?.role || 'ngo'}</span>
              </div>
              <div>
                <span className="text-slate-400 block">User ID</span>
                <span className="font-semibold font-mono text-slate-800">#{profileData?.user_id}</span>
              </div>
            </div>
          </div>
        </div>
      ) : (
        /* ======================================================== */
        /* MODE 2: EDIT PROFILE FORM                                */
        /* ======================================================== */
        <form onSubmit={handleSubmit} className="space-y-6">
          <div className="bg-white rounded-3xl border border-slate-200/80 p-6 sm:p-8 shadow-xs space-y-6">
            <div className="border-b border-slate-100 pb-3 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900">Edit NGO Profile</h3>
                <p className="text-xs text-slate-500">
                  Update your organization details. Protected fields like Email and Role cannot be changed.
                </p>
              </div>
            </div>

            {/* Group 1: Organization Details */}
            <div className="space-y-4">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Organization Information
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    NGO / Organization Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="ngo_name"
                    value={formData.ngo_name}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    required
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.ngo_name ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.ngo_name && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.ngo_name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Registration Number <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="registration_number"
                    value={formData.registration_number}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    required
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-mono font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.registration_number ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.registration_number && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.registration_number}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Beneficiary Capacity <span className="text-slate-400 font-normal">(Persons Served)</span>
                  </label>
                  <input
                    type="number"
                    name="beneficiary_capacity"
                    min="1"
                    value={formData.beneficiary_capacity}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    placeholder="e.g. 250"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.beneficiary_capacity ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.beneficiary_capacity && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.beneficiary_capacity}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Organization Phone <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="organization_phone"
                    value={formData.organization_phone}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    placeholder="e.g. 080-23456789"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.organization_phone ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.organization_phone && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.organization_phone}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Group 2: Contact Person & Representative */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Official Representative
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Contact Person Name <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="contact_person"
                    value={formData.contact_person}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    required
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.contact_person ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.contact_person && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.contact_person}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    User Full Name <span className="text-slate-400 font-normal">(Account)</span>
                  </label>
                  <input
                    type="text"
                    name="full_name"
                    value={formData.full_name}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.full_name ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.full_name && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.full_name}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    User Phone
                  </label>
                  <input
                    type="text"
                    name="phone"
                    value={formData.phone}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.phone ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.phone && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.phone}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Group 3: Address & Location */}
            <div className="space-y-4 pt-4 border-t border-slate-100">
              <h4 className="text-xs font-bold uppercase tracking-wider text-slate-400">
                Location & Operations
              </h4>

              <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
                <div className="sm:col-span-3">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Operational Address <span className="text-rose-500">*</span>
                  </label>
                  <textarea
                    rows={3}
                    name="operational_address"
                    value={formData.operational_address}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    required
                    placeholder="Physical address for community kitchen or distribution center"
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.operational_address ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.operational_address && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.operational_address}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    City <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="city"
                    value={formData.city}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    required
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.city ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.city && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.city}</p>
                  )}
                </div>

                <div>
                  <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5">
                    Pincode <span className="text-rose-500">*</span>
                  </label>
                  <input
                    type="text"
                    name="pincode"
                    value={formData.pincode}
                    onChange={handleInputChange}
                    onBlur={handleBlur}
                    required
                    className={`w-full px-4 py-2.5 rounded-xl border text-sm font-semibold text-slate-800 focus:outline-hidden focus:ring-2 focus:ring-emerald-500/20 ${
                      fieldErrors.pincode ? 'border-rose-300 bg-rose-50/30' : 'border-slate-200'
                    }`}
                  />
                  {fieldErrors.pincode && (
                    <p className="text-xs text-rose-600 mt-1">{fieldErrors.pincode}</p>
                  )}
                </div>
              </div>
            </div>

            {/* Read-Only Non-Editable Information Notice */}
            <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 text-xs text-slate-500 flex items-center justify-between">
              <div>
                <span className="font-bold text-slate-700">Account Email:</span> {profileData?.email}
              </div>
              <span className="font-semibold text-slate-400">Read-Only</span>
            </div>

            {/* Actions */}
            <div className="pt-4 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCancelEdit}
                disabled={saving}
                className="px-5 py-2.5 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-50 disabled:opacity-40 transition-colors"
              >
                Cancel
              </button>
              <button
                type="submit"
                disabled={saving}
                className="inline-flex items-center gap-2 px-6 py-2.5 text-xs sm:text-sm font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white shadow-xs transition-colors disabled:opacity-50"
              >
                {saving ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Saving Profile...</span>
                  </>
                ) : (
                  'Save Profile'
                )}
              </button>
            </div>
          </div>
        </form>
      )}
    </div>
  );
};

export default NgoProfilePage;
