import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { authService } from '../../services/authService';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const NgoRegisterPage = () => {
  const navigate = useNavigate();

  const [formData, setFormData] = useState({
    ngo_name: '',
    registration_number: '',
    contact_person: '',
    full_name: '',
    phone: '',
    email: '',
    operational_address: '',
    city: '',
    pincode: '',
    beneficiary_capacity: 50,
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
      case 'ngo_name':
        if (!value.trim()) err = 'NGO / Organization name is required.';
        else if (value.trim().length < 2 || value.trim().length > 255)
          err = 'NGO name must be between 2 and 255 characters.';
        break;
      case 'registration_number':
        if (!value.trim()) err = 'Government registration number is required.';
        else if (value.trim().length < 2 || value.trim().length > 100)
          err = 'Registration number must be between 2 and 100 characters.';
        break;
      case 'contact_person':
        if (!value.trim()) err = 'Authorized contact person is required.';
        else if (value.trim().length < 2 || value.trim().length > 150)
          err = 'Contact person must be between 2 and 150 characters.';
        break;
      case 'phone':
        if (!value.trim()) err = 'Phone number is required.';
        else if (value.trim().length < 5 || value.trim().length > 20)
          err = 'Phone number must be between 5 and 20 characters.';
        else if (!/^[0-9+\-\s()]+$/.test(value.trim()))
          err = 'Please enter a valid phone number.';
        break;
      case 'email':
        if (!value.trim()) err = 'Official email address is required.';
        else if (!EMAIL_REGEX.test(value.trim()))
          err = 'Please enter a valid email address.';
        break;
      case 'operational_address':
        if (!value.trim()) err = 'Operational facility address is required.';
        else if (value.trim().length < 3)
          err = 'Operational address must be at least 3 characters.';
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
      case 'beneficiary_capacity': {
        const num = Number(value);
        if (value === '' || value === null || value === undefined) {
          err = 'Beneficiary capacity is required.';
        } else if (isNaN(num) || !Number.isInteger(num) || num < 0) {
          err = 'Beneficiary capacity must be a non-negative whole number.';
        }
        break;
      }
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
      'ngo_name',
      'registration_number',
      'contact_person',
      'phone',
      'email',
      'operational_address',
      'city',
      'pincode',
      'beneficiary_capacity',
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
        ngo_name: formData.ngo_name.trim(),
        registration_number: formData.registration_number.trim(),
        contact_person: formData.contact_person.trim(),
        full_name: formData.full_name.trim() || formData.contact_person.trim(),
        phone: formData.phone.trim(),
        email: formData.email.trim().toLowerCase(),
        operational_address: formData.operational_address.trim(),
        city: formData.city.trim(),
        pincode: formData.pincode.trim(),
        beneficiary_capacity: parseInt(formData.beneficiary_capacity, 10) || 0,
        password: formData.password,
      };

      await authService.registerNgo(payload);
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
        <div className="max-w-lg w-full bg-white rounded-3xl border border-blue-200 p-8 sm:p-10 shadow-sm text-center space-y-6">
          <div className="w-16 h-16 rounded-2xl bg-blue-100 text-blue-800 flex items-center justify-center text-3xl mx-auto border border-blue-200">
            ✓
          </div>

          <div className="space-y-2">
            <h1 className="text-2xl font-black text-slate-900 tracking-tight">
              NGO Registration Submitted!
            </h1>
            <p className="text-sm text-slate-600 leading-relaxed">
              Your Non-Profit organization registration for{' '}
              <strong className="text-slate-900">{formData.ngo_name}</strong> has been successfully
              logged.
            </p>
          </div>

          <div className="p-4 bg-amber-50 rounded-2xl border border-amber-200 text-left text-xs space-y-2 text-amber-900">
            <div className="flex items-center gap-2 font-bold text-amber-800">
              <span>⏳</span>
              <span>Account Status: Pending Administrator Verification</span>
            </div>
            <p className="text-amber-800/90 leading-relaxed">
              To protect recipient communities and ensure that surplus food reaches bona fide
              charities, platform administrators verify each organization's registration
              credentials before enabling claim requests and pickup coordination.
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
          <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-blue-100 text-blue-800 text-xs font-bold uppercase tracking-wider">
            <span>🤝</span> Verified NGO Partner Registration
          </div>
          <h1 className="text-3xl font-black text-slate-900 tracking-tight">
            Register Your Non-Profit Organization
          </h1>
          <p className="text-xs sm:text-sm text-slate-500 max-w-xl mx-auto">
            Join FoodBridge to discover surplus edible meals from local restaurants, caterers, and
            supermarkets. Coordinate safe collections and distribute food directly to beneficiaries.
          </p>
        </div>

        {serverError && (
          <ErrorMessage message={serverError} onDismiss={() => setServerError(null)} />
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-6">
          {/* Section 1: NGO Credentials */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 mb-3 pb-1 border-b border-slate-100">
              1. Non-Profit Organization Details
            </h2>
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  NGO / Charity Name <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="ngo_name"
                  value={formData.ngo_name}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="e.g. Hope Shelter & Care Foundation"
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.ngo_name
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.ngo_name && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.ngo_name}</p>
                )}
              </div>

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Govt Registration / Trust Number <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="registration_number"
                  value={formData.registration_number}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="e.g. REG-88342/2021"
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.registration_number
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                {fieldErrors.registration_number && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.registration_number}</p>
                )}
              </div>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 mt-4">
              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Authorized Contact Person <span className="text-rose-500">*</span>
                </label>
                <input
                  type="text"
                  name="contact_person"
                  value={formData.contact_person}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="Director / Coordinator Name"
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

              <div>
                <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                  Beneficiary Capacity (People Served) <span className="text-rose-500">*</span>
                </label>
                <input
                  type="number"
                  name="beneficiary_capacity"
                  min="0"
                  step="1"
                  value={formData.beneficiary_capacity}
                  onChange={handleChange}
                  onBlur={handleBlur}
                  placeholder="e.g. 100"
                  disabled={loading}
                  className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                    fieldErrors.beneficiary_capacity
                      ? 'border-rose-400 bg-rose-50/20'
                      : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                  }`}
                />
                <p className="text-[11px] text-slate-400 mt-1">
                  Approximate number of persons supported daily.
                </p>
                {fieldErrors.beneficiary_capacity && (
                  <p className="text-xs text-rose-600 mt-1">{fieldErrors.beneficiary_capacity}</p>
                )}
              </div>
            </div>
          </div>

          {/* Section 2: Contact & Sign In Credentials */}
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
                  placeholder="coordinator@shelter.org"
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

          {/* Section 3: Facility / Operating Address */}
          <div>
            <h2 className="text-xs font-bold uppercase tracking-widest text-emerald-800 mb-3 pb-1 border-b border-slate-100">
              3. Operational Facility Address
            </h2>
            <div>
              <label className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1">
                Facility / Distribution Center Address <span className="text-rose-500">*</span>
              </label>
              <input
                type="text"
                name="operational_address"
                value={formData.operational_address}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="Shelter / Kitchen Address, Landmark, Street"
                disabled={loading}
                className={`w-full px-3 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                  fieldErrors.operational_address
                    ? 'border-rose-400 bg-rose-50/20'
                    : 'border-slate-300 focus:ring-2 focus:ring-emerald-600'
                }`}
              />
              {fieldErrors.operational_address && (
                <p className="text-xs text-rose-600 mt-1">{fieldErrors.operational_address}</p>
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

          {/* Form Submit */}
          <div className="pt-4 border-t border-slate-100">
            <button
              type="submit"
              disabled={loading}
              className="w-full py-3.5 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed"
            >
              {loading ? (
                <>
                  <LoadingSpinner size="sm" color="white" />
                  <span>Submitting NGO Registration...</span>
                </>
              ) : (
                'Create Verified NGO Account'
              )}
            </button>
          </div>
        </form>

        {/* Footer Navigation Links */}
        <div className="pt-2 text-center text-xs text-slate-500 space-y-2 border-t border-slate-100">
          <p>
            Already registered as an NGO?{' '}
            <Link to="/login" className="font-bold text-emerald-700 hover:text-emerald-800">
              Sign In here →
            </Link>
          </p>
          <p>
            Representing a food donor establishment?{' '}
            <Link to="/register/donor" className="font-bold text-emerald-700 hover:text-emerald-800">
              Register as a Food Donor instead
            </Link>
          </p>
        </div>
      </div>
    </div>
  );
};

export default NgoRegisterPage;
