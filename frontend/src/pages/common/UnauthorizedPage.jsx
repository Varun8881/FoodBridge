import React from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import { ROLES } from '../../utils/constants';

export const UnauthorizedPage = () => {
  const { user } = useAuth();

  const getHomePath = () => {
    if (!user) return '/login';
    if (user.role === ROLES.DONOR) return '/donor/dashboard';
    if (user.role === ROLES.NGO) return '/ngo/dashboard';
    if (user.role === ROLES.ADMIN) return '/admin/dashboard';
    return '/';
  };

  return (
    <div className="min-h-[70vh] flex items-center justify-center px-4 py-16 bg-slate-50">
      <div className="max-w-md w-full text-center space-y-6 bg-white p-8 sm:p-10 rounded-3xl border border-rose-200 shadow-xs">
        <div className="w-20 h-20 rounded-3xl bg-rose-50 text-rose-600 flex items-center justify-center text-4xl mx-auto border border-rose-200">
          🚫
        </div>

        <div>
          <h1 className="text-5xl font-black text-slate-900 tracking-tight">403</h1>
          <h2 className="text-xl font-bold text-slate-800 mt-2">Access Restricted</h2>
          <p className="text-sm text-slate-500 mt-2 leading-relaxed">
            You do not have permission to access this resource. Your account role (<strong className="text-slate-700 uppercase">{user?.role || 'Guest'}</strong>) is not authorized for this section.
          </p>
        </div>

        <div className="pt-2 flex flex-col sm:flex-row gap-3 justify-center">
          <Link
            to={getHomePath()}
            className="px-6 py-2.5 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs transition-colors shadow-xs"
          >
            Return to Dashboard
          </Link>
          <Link
            to="/"
            className="px-6 py-2.5 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors"
          >
            Back to Home
          </Link>
        </div>
      </div>
    </div>
  );
};

export default UnauthorizedPage;
