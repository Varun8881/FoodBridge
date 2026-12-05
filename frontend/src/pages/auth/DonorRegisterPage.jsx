import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authService } from '../../services/authService';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';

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

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const DonorRegisterPage = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    organization_name: '',
    org_type: 'restaurant',
    contact_person: '',
    full_name: '',
    phone: '',
    email: '',
    address: '',
    city: '',
    pincode: '',
    fssai_license_no: '',
    password: '',
    confirmPassword: '',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [success, setSuccess] = useState(false);

  // Compute password strength
  const getPasswordStrength = (pwd) => {
    if (!pwd) return { score: 0, label: '', color: '' };
    let score = 0;
    if (pwd.length >= 8) score += 1;
    if (pwd.length >= 12) score += 1;
    if (/[A-Z]/.test(pwd) && /[a-z]/.test(pwd)) score += 1;
    if (/\d/.test(pwd)) score += 1;
    if (/[^A-Za-z0-9]/.test(pwd)) score += 1;

    if (score <= 1) return { score: 1, label: 'Weak (min 8 chars required)', color: 'bg-rose-500' };
    if (score <= 3) return { score: 2, label: 'Medium', color: 'bg-amber-500' };
    return { score: 3, label: 'Strong', color: 'bg-emerald-600' };
  };

  const passwordStrength = getPasswordStrength(formData.password);

  const validateField = (name, value, allValues = formData) => {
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
      case 'phone':
        if (!value.trim()) err = 'Contact phone number is required.';
        else if (value.trim().length < 5 || value.trim().length > 20)
          err = 'Phone number must be between 5 and 20 characters.';
        else if (!/^[0-9+\-\s()]+$/.test(value.trim()))
          err = 'Please enter a valid phone number.';
        break;
      case 'email':
        if (!value.trim()) err = 'Email address is required.';
        else if (!EMAIL_REGEX.test(value.trim()))
          err = 'Please enter a valid email address.';
        break;
      case 'address':
        if (!value.trim()) err = 'Physical pickup address is required.';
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
          err = 'FSSAI License number cannot exceed 100 characters.';
        break;
      case 'password':
        if (!value) err = 'Password is required.';
        else if (value.length < 8) err = 'Password must be at least 8 characters.';
        else if (value.length > 128) err = 'Password cannot exceed 128 characters.';
        break;
      case 'confirmPassword':
        if (!value) err = 'Please confirm your password.';
        else if (value !== allValues.password) err = 'Passwords do not match.';
        break;
      default:
        break;
    }
    return err;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    const updated = { ...formData, [name]: value };
    setFormData(updated);

    if (serverError) setServerError(null);

    if (touched[name]) {
      const err = validateField(name, value, updated);
      setFieldErrors((prev) => ({ ...prev, [name]: err }));
    }

    // Revalidate confirmPassword when password changes
    if (name === 'password' && touched.confirmPassword) {
      const confirmErr = validateField('confirmPassword', formData.confirmPassword, updated);
      setFieldErrors((prev) => ({ ...prev, confirmPassword: confirmErr }));
    }
  };

  const handleBlur = (e) => {
    const { name, value } = e.target;
    setTouched((prev) => ({ ...prev, [name]: true }));
    const err = validateField(name, value, formData);
    setFieldErrors((prev) => ({ ...prev, [name]: err }));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    // Validate all required fields
    const errors = {};
    const keysToValidate = [
      'organization_name',
      'org_type',
      'contact_person',
      'phone',
      'email',
      'address',
      'city',
      'pincode',
      'password',
      'confirmPassword',
    ];

    keysToValidate.forEach((key) => {
      const err = validateField(key, formData[key], formData);
      if (err) errors[key] = err;
    });

    const allTouched = keysToValidate.reduce((acc, k) => ({ ...acc, [k]: true }), {});
    setTouched(allTouched);
    setFieldErrors(errors);

    if (Object.keys(errors).length > 0) {
      setServerError('Please correct the highlighted validation errors before submitting.');
      return;
    }

    setLoading(true);
    setServerError(null);

    try {
      const payload = {
        organization_name: formData.organization_name.trim(),
        org_type: formData.org_type,
        contact_person: formData.contact_person.trim(),
        full_name: formData.full_name.trim() || formData.contact_person.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim().toLowerCase(),
        address: formData.address.trim(),
        city: formData.city.trim(),
        pincode: formData.pincode.trim(),
        password: formData.password,
      };

      if (formData.fssai_license_no.trim()) {
        payload.fssai_license_no = formData.fssai_license_no.trim();
      }

      await authService.registerDonor(payload);
      setSuccess(true);
    } catch (err) {
      let msg =
        err.response?.data?.message ||
        err.message ||
        'Registration failed. Please check your connection and try again.';
      if (err.response?.data?.errors) {
        const backendErrors = err.response.data.errors;
        const errList = Object.entries(backendErrors)
          .map(([k, v]) => `${k}: ${Array.isArray(v) ? v.join(', ') : v}`)
          .join('; ');
        msg = `${msg} (${errList})`;
      }
      setServerError(msg);
    } finally {
      setLoading(false);
    }
  };

  // Registration Success Screen
  if (success) {
    return (
      <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-slate-50">
        <div className="max-w-lg w-full bg-white rounded-3xl border border-emerald-200 p-8 sm:p-10 shadow-sm text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-emerald-100 text-emerald-800 flex items-center justify-center text-3xl mx-auto border border-emerald-200">
            ✓
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              Registration Successfully Received!
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your Food Donor registration for{' '}
              <strong className="text-slate-900">{formData.organization_name}</strong> has been
              recorded in the system.
            </p>
          </div>

          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-left text-xs space-y-2 text-amber-900">
            <div className="flex items-center gap-2 font-bold text-amber-800">
              <span>⏳</span>
              <span>Account Status: Pending Administrator Verification</span>
            </div>
            <p className="text-amber-800/90 leading-relaxed">
              To guarantee food safety and genuine surplus distribution, all new donor accounts are
              reviewed by platform administrators before donation listings can be published. You
              will receive an alert once your verification is complete.
            </p>
          </div>

          <div className="pt-2 flex flex-col sm:flex-row gap-3">
            <button
              onClick={() => navigate('/login')}
              className="flex-1 py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-colors shadow-xs"
            >
              Sign In to Your Account →
            </button>
            <Link
              to="/"
              className="py-3 px-4 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-sm transition-colors"
            >
              Back to Home
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-[85vh] flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="max-w-3xl w-full bg-white rounded-3xl border border-slate-200 p-8 sm:p-12 shadow-sm space-y-8">
        {/* Header */}
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-100 text-emerald-800 text-xs font-bold uppercase tracking-wider">
            <span>🍲</span> Food Donor Registration
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Register Your Food Establishment
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-xl mx-auto">
            Connect your restaurant, hotel, bakery, or catering kitchen to verified local charities.
            Prevent food wastage, track surplus rescue, and feed communities securely.
          </p>
        </div>

        {serverError && (
          <ErrorMessage message={serverError} onDismiss={() => setServerError(null)} />
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Section 1: Organization Details */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 mb-3 pb-1 border-b border-slate-100">
              1. Business & Organization Information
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
                  placeholder="e.g. Green Leaf Bistro & Catering"
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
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
                  Organization Type <span className="text-rose-500">*</span>
                </label>
                <select
                  name="org_type"
                  value={formData.org_type}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  disabled={loading}
                  className="w-full px-3 py-2.5 rounded-xl border border-slate-300 text-sm focus:ring-2 focus:ring-emerald-600 focus:outline-none bg-white"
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
                  placeholder="14-digit FSSAI License No."
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.fssai_license_no
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                <p className="text-[11px] text-slate-400 mt-1">Helps expedite food safety verification.</p>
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
                  placeholder="Manager / Owner Name"
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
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

          {/* Section 2: Contact & Login Credentials */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 mb-3 pb-1 border-b border-slate-100">
              2. Contact & Sign In Credentials
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Official Email Address <span className="text-rose-500">*</span>
                </label>
                <input
                  type="email"
                  name="email"
                  autoComplete="email"
                  value={formData.email}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="manager@restaurant.com"
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.email
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.email && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.email}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Contact Phone Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="tel"
                  name="phone"
                  autoComplete="tel"
                  value={formData.phone}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="+91 9876543210"
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.phone
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.phone && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.phone}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Password (min 8 chars) <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    name="password"
                    autoComplete="new-password"
                    value={formData.password}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder="••••••••"
                    disabled={loading}
                    className={`w-full pl-3 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                      fieldErrors.password
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm focus:outline-none p-1"
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    tabIndex={-1}
                  >
                    {showPassword ? '🙈' : '👁️'}
                  </button>
                </div>
                {/* Password strength guidance */}
                {formData.password && (
                  <div className="mt-1.5 space-y-1">
                    <div className="h-1.5 w-full bg-slate-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full transition-all duration-300 ${passwordStrength.color}`}
                        style={{ width: `${(passwordStrength.score / 3) * 100}%` }}
                      />
                    </div>
                    <p className="text-[11px] text-slate-500">
                      Strength: <strong className="text-slate-700">{passwordStrength.label}</strong>
                    </p>
                  </div>
                )}
                {fieldErrors.password && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.password}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Confirm Password <span className="text-rose-500">*</span>
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    name="confirmPassword"
                    autoComplete="new-password"
                    value={formData.confirmPassword}
                    onChange={handleChange}
                    onBlur={handleBlur}
                    placeholder="••••••••"
                    disabled={loading}
                    className={`w-full pl-3 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                      fieldErrors.confirmPassword
                        ? 'border-rose-400 bg-rose-50/20'
                        : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                    }`}
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm focus:outline-none p-1"
                    aria-label={showConfirmPassword ? 'Hide password' : 'Show password'}
                    tabIndex={-1}
                  >
                    {showConfirmPassword ? '🙈' : '👁️'}
                  </button>
                </div>
                {fieldErrors.confirmPassword && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.confirmPassword}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 3: Physical Pickup Address */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 mb-3 pb-1 border-b border-slate-100">
              3. Pickup Location & Logistics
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
                placeholder="Shop No. / Building, Street Name, Landmark"
                disabled={loading}
                className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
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
                  placeholder="e.g. Mumbai, Bengaluru"
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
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
                  Pincode / Postal Code <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="pincode"
                  value={formData.pincode}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="e.g. 560001"
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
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

          {/* Form Actions */}
          <div className="pt-4 border-t border-slate-100">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <LoadingSpinner size="sm" color="white" />
                  <span>Submitting Donor Registration...</span>
                </>
              ) : (
                'Create Food Donor Account'
              )}
            </button>
          </div>
        </form>

        {/* Footer Navigation Links */}
        <div className="pt-2 text-center text-xs text-slate-500 space-y-2 border-t border-slate-100">
          <p>
            Already have a donor account?{' '}
            <Link to="/login" className="font-bold text-emerald-700 hover:text-emerald-800">
              Sign In here →
            </Link>
          </p>
          <p>
            Representing a non-profit organization?{' '}
            <Link to="/register/ngo" className="font-bold text-amber-700 hover:text-amber-800">
              Register as an NGO Partner instead
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default DonorRegisterPage;
