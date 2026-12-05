import React, { useState, useEffect } from 'react';
import { Link, useNavigate, useLocation } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import ErrorMessage from '../../components/common/ErrorMessage';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { ROLES, ACCOUNT_STATUS } from '../../utils/constants';

const EMAIL_REGEX = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export const LoginPage = () => {
  const { login, isAuthenticated, user } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();

  const [formData, setFormData] = useState({
    email: '',
    password: '',
  });

  const [fieldErrors, setFieldErrors] = useState({});
  const [touched, setTouched] = useState({});
  const [showPassword, setShowPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [serverError, setServerError] = useState(null);
  const [sessionExpiredNotice, setSessionExpiredNotice] = useState(false);

  // Check if redirected due to expired session
  useEffect(() => {
    const params = new URLSearchParams(location.search);
    if (params.get('expired') === 'true') {
      setSessionExpiredNotice(true);
    }
  }, [location.search]);

  // Helper to determine destination based on user role and verification status
  const getDestinationPath = (usr, redirectState) => {
    if (!usr) return '/';

    // Unverified accounts (pending, suspended, rejected) must always land on account-status
    if (usr.role !== ROLES.ADMIN && usr.status !== ACCOUNT_STATUS.VERIFIED) {
      return '/account-status';
    }

    // Admins always go to admin dashboard
    if (usr.role === ROLES.ADMIN) {
      return '/admin/dashboard';
    }

    // If there is a return URL and user is verified, respect it
    if (redirectState?.from?.pathname && redirectState.from.pathname !== '/account-status') {
      return redirectState.from.pathname;
    }

    if (usr.role === ROLES.DONOR) {
      return '/donor/dashboard';
    }
    if (usr.role === ROLES.NGO) {
      return '/ngo/dashboard';
    }

    return '/';
  };

  // If already authenticated and state is restored, navigate accordingly
  useEffect(() => {
    if (isAuthenticated && user) {
      const dest = getDestinationPath(user, location.state);
      navigate(dest, { replace: true });
    }
  }, [isAuthenticated, user, navigate, location.state]);

  const validateField = (name, value) => {
    let error = null;
    if (name === 'email') {
      if (!value.trim()) {
        error = 'Email address is required.';
      } else if (!EMAIL_REGEX.test(value.trim())) {
        error = 'Please enter a valid email address.';
      }
    } else if (name === 'password') {
      if (!value) {
        error = 'Password is required.';
      }
    }
    return error;
  };

  const handleChange = (e) => {
    const { name, value } = e.target;
    setFormData((prev) => ({ ...prev, [name]: value }));

    if (serverError) setServerError(null);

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

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (loading) return;

    // Validate all fields
    const emailErr = validateField('email', formData.email);
    const passErr = validateField('password', formData.password);

    setTouched({ email: true, password: true });
    setFieldErrors({ email: emailErr, password: passErr });

    if (emailErr || passErr) {
      return;
    }

    setLoading(true);
    setServerError(null);
    setSessionExpiredNotice(false);

    const result = await login(formData.email.trim().toLowerCase(), formData.password);
    setLoading(false);

    if (!result.success) {
      setServerError(result.error || 'Authentication failed. Please check your email and password.');
    } else {
      const loggedUser = result.user || result.data?.user;
      const destination = getDestinationPath(loggedUser, location.state);
      navigate(destination, { replace: true });
    }
  };

  return (
    <div className="min-h-[80vh] flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="max-w-md w-full bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm space-y-6">
        <div className="text-center space-y-2">
          <div className="w-14 h-14 rounded-2xl bg-emerald-700 text-white flex items-center justify-center text-2xl mx-auto shadow-xs">
            🍲
          </div>
          <h1 className="text-2xl font-black text-slate-900 tracking-tight">Sign In to FoodBridge</h1>
          <p className="text-xs text-slate-500">Access your donor, NGO, or administrator console</p>
        </div>

        {sessionExpiredNotice && (
          <div className="p-3 bg-amber-50 border border-amber-200 rounded-xl text-amber-800 text-xs flex items-center gap-2">
            <span>⏰</span>
            <span>Your session has expired. Please sign in again to continue.</span>
          </div>
        )}

        {serverError && (
          <ErrorMessage message={serverError} onDismiss={() => setServerError(null)} />
        )}

        <form onSubmit={handleSubmit} noValidate className="space-y-4">
          {/* Email Field */}
          <div>
            <label
              htmlFor="email-input"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Email Address <span className="text-rose-500">*</span>
            </label>
            <input
              id="email-input"
              type="email"
              name="email"
              autoComplete="email"
              value={formData.email}
              onChange={handleChange}
              onBlur={handleBlur}
              placeholder="e.g. contact@restaurant.com"
              disabled={loading}
              className={`w-full px-3.5 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                fieldErrors.email
                  ? 'border-rose-400 focus:ring-2 focus:ring-rose-200 bg-rose-50/20'
                  : 'border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:border-transparent'
              } disabled:bg-slate-100 disabled:text-slate-400`}
            />
            {fieldErrors.email && (
              <p className="text-xs text-rose-600 mt-1 font-medium">{fieldErrors.email}</p>
            )}
          </div>

          {/* Password Field with Visibility Toggle */}
          <div>
            <label
              htmlFor="password-input"
              className="block text-xs font-bold text-slate-700 uppercase tracking-wider mb-1.5"
            >
              Password <span className="text-rose-500">*</span>
            </label>
            <div className="relative">
              <input
                id="password-input"
                type={showPassword ? 'text' : 'password'}
                name="password"
                autoComplete="current-password"
                value={formData.password}
                onChange={handleChange}
                onBlur={handleBlur}
                placeholder="••••••••"
                disabled={loading}
                className={`w-full pl-3.5 pr-10 py-2.5 rounded-xl border text-sm focus:outline-none transition-all ${
                  fieldErrors.password
                    ? 'border-rose-400 focus:ring-2 focus:ring-rose-200 bg-rose-50/20'
                    : 'border-slate-300 focus:ring-2 focus:ring-emerald-600 focus:border-transparent'
                } disabled:bg-slate-100 disabled:text-slate-400`}
              />
              <button
                type="button"
                onClick={() => setShowPassword((prev) => !prev)}
                className="absolute right-3 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 text-sm focus:outline-none p-1 rounded-md"
                aria-label={showPassword ? 'Hide password' : 'Show password'}
                tabIndex={-1}
              >
                {showPassword ? '🙈' : '👁️'}
              </button>
            </div>
            {fieldErrors.password && (
              <p className="text-xs text-rose-600 mt-1 font-medium">{fieldErrors.password}</p>
            )}
          </div>

          {/* Submit Button */}
          <button
            type="submit"
            disabled={loading}
            className="w-full py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-all shadow-xs flex items-center justify-center gap-2 disabled:opacity-60 disabled:cursor-not-allowed mt-2"
          >
            {loading ? (
              <>
                <LoadingSpinner size="sm" color="white" />
                <span>Signing In...</span>
              </>
            ) : (
              'Sign In'
            )}
          </button>
        </form>

        <div className="pt-4 border-t border-slate-100 text-center space-y-3">
          <p className="text-xs text-slate-500">New organization to FoodBridge?</p>
          <div className="flex flex-col sm:flex-row gap-2 justify-center text-xs font-bold">
            <Link
              to="/register/donor"
              className="px-3.5 py-2 rounded-xl bg-emerald-50 text-emerald-800 hover:bg-emerald-100 transition-colors border border-emerald-100 text-center"
            >
              🍲 Register as Food Donor
            </Link>
            <Link
              to="/register/ngo"
              className="px-3.5 py-2 rounded-xl bg-amber-50 text-amber-800 hover:bg-amber-100 transition-colors border border-amber-100 text-center"
            >
              🤝 Register as NGO Partner
            </Link>
          </div>
          <p className="text-[11px] text-slate-400 pt-1">
            Note: Platform administrators use official credentials and cannot register publicly.
          </p>
        </div>
      </div>
    </div>
  );
};

export default LoginPage;
