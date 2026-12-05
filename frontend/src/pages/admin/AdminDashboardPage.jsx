import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import adminService from '../../services/adminService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';

export const AdminDashboardPage = () => {
  const { user } = useAuth();
  const [dashboard, setDashboard] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const fetchDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await adminService.getDashboardStatistics();
      setDashboard(data.dashboard || null);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load administrator statistics. Please verify backend connection.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchDashboard();
  }, [fetchDashboard]);

  const totalPendingAccounts =
    (dashboard?.pending_donor_accounts || 0) + (dashboard?.pending_ngo_accounts || 0);

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <div className="flex flex-wrap items-center gap-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
              Admin Console
            </span>
            <span className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-semibold bg-emerald-50 text-emerald-800 border border-emerald-200">
              <span className="w-2 h-2 rounded-full bg-emerald-500 animate-pulse" />
              Live System Aggregates
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-2.5">
            Platform Administration
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Welcome, <strong className="text-slate-800">{user?.full_name || user?.email}</strong>.
            Monitor community onboarding, food listings, claim requests, and collection fulfillments.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Link
            to="/admin/users"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-purple-700 text-white text-xs sm:text-sm font-bold hover:bg-purple-800 transition-colors shadow-xs"
          >
            <span>User Management</span>
            <span aria-hidden="true">→</span>
          </Link>

          <button
            onClick={fetchDashboard}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            title="Refresh statistics"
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

      {/* Main Content Feed */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <LoadingSpinner size="lg" color="emerald" />
          <p className="text-sm font-medium text-slate-500">Loading platform statistics...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <ErrorMessage message={error} retry={fetchDashboard} />
        </div>
      ) : (
        <div className="space-y-8 animate-fadeIn">
          {/* Action Required: Urgent Pending Approvals Banner */}
          {totalPendingAccounts > 0 && (
            <div className="bg-gradient-to-r from-amber-500/10 via-amber-500/5 to-transparent border-l-4 border-amber-500 p-6 rounded-3xl border border-amber-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4">
              <div className="flex items-start gap-4">
                <div className="w-12 h-12 rounded-2xl bg-amber-100 text-amber-800 flex items-center justify-center text-2xl shrink-0">
                  ⚠️
                </div>
                <div>
                  <h3 className="text-base sm:text-lg font-black text-amber-950">
                    {totalPendingAccounts} Account{totalPendingAccounts === 1 ? '' : 's'} Awaiting Verification
                  </h3>
                  <p className="text-xs sm:text-sm text-amber-900/80 mt-0.5 leading-relaxed">
                    Donors and NGOs require administrator review of their licenses and credentials before they can donate or claim surplus food.
                  </p>
                </div>
              </div>

              <div className="flex items-center gap-2.5 w-full sm:w-auto">
                <Link
                  to="/admin/users?status=pending"
                  className="w-full sm:w-auto inline-flex items-center justify-center gap-1.5 px-4 py-2.5 rounded-xl bg-amber-600 text-white text-xs sm:text-sm font-bold hover:bg-amber-700 transition-colors shadow-xs"
                >
                  Review Pending Accounts ({totalPendingAccounts})
                </Link>
              </div>
            </div>
          )}

          {/* Section 1: User Verification & Account Moderation Pipeline */}
          <div className="space-y-4">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Account Verification & Lifecycle
                </h2>
                <p className="text-xs text-slate-500">
                  Account approval pipeline and status breakdowns
                </p>
              </div>

              <Link
                to="/admin/users"
                className="text-xs font-bold text-purple-700 hover:text-purple-900 hover:underline"
              >
                Open User Directory →
              </Link>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* Pending Donors */}
              <Link
                to="/admin/users?role=donor&status=pending"
                className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-amber-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Pending Donors</span>
                  <span className="text-lg">🍲</span>
                </div>
                <p className="text-3xl font-black text-amber-600 mt-2">
                  {dashboard.pending_donor_accounts ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium group-hover:text-amber-700 transition-colors">
                  Awaiting FSSAI / Org Review →
                </p>
              </Link>

              {/* Pending NGOs */}
              <Link
                to="/admin/users?role=ngo&status=pending"
                className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-amber-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Pending NGOs</span>
                  <span className="text-lg">🏢</span>
                </div>
                <p className="text-3xl font-black text-amber-600 mt-2">
                  {dashboard.pending_ngo_accounts ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium group-hover:text-amber-700 transition-colors">
                  Awaiting Darpan / Reg Review →
                </p>
              </Link>

              {/* Verified Users */}
              <Link
                to="/admin/users?status=verified"
                className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-emerald-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Verified Users</span>
                  <span className="text-lg">✓</span>
                </div>
                <p className="text-3xl font-black text-emerald-700 mt-2">
                  {dashboard.verified_users ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium group-hover:text-emerald-700 transition-colors">
                  Active & eligible community →
                </p>
              </Link>

              {/* Suspended Users */}
              <Link
                to="/admin/users?status=suspended"
                className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-rose-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Suspended Users</span>
                  <span className="text-lg">⛔</span>
                </div>
                <p className="text-3xl font-black text-rose-600 mt-2">
                  {dashboard.suspended_users ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium group-hover:text-rose-700 transition-colors">
                  Access blocked / restricted →
                </p>
              </Link>

              {/* Rejected Users */}
              <Link
                to="/admin/users?status=rejected"
                className="bg-white p-5 rounded-2xl border border-slate-200/80 hover:border-slate-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Rejected Users</span>
                  <span className="text-lg">✕</span>
                </div>
                <p className="text-3xl font-black text-slate-700 mt-2">
                  {dashboard.rejected_users ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium group-hover:text-slate-700 transition-colors">
                  Applications denied →
                </p>
              </Link>
            </div>
          </div>

          {/* Section 2: User Community Demographics */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                User Community Demographics
              </h2>
              <p className="text-xs text-slate-500">
                Total registered user accounts across stakeholder groups
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-3 gap-6">
              {/* Total Users */}
              <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs">
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Users</span>
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center text-lg">
                    👥
                  </div>
                </div>
                <p className="text-3xl sm:text-4xl font-black text-slate-900 mt-3">
                  {dashboard.total_users ?? 0}
                </p>
                <p className="text-xs text-slate-500 mt-1">
                  All platform accounts registered to date
                </p>
              </div>

              {/* Total Donors */}
              <Link
                to="/admin/users?role=donor"
                className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Food Donors</span>
                  <div className="w-10 h-10 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-lg">
                    🍲
                  </div>
                </div>
                <p className="text-3xl sm:text-4xl font-black text-slate-900 mt-3">
                  {dashboard.total_donors ?? 0}
                </p>
                <p className="text-xs text-slate-500 mt-1 group-hover:text-emerald-700 transition-colors">
                  Hotels, restaurants, supermarkets, and caterers →
                </p>
              </Link>

              {/* Total NGOs */}
              <Link
                to="/admin/users?role=ngo"
                className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs hover:border-blue-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">NGOs & Shelters</span>
                  <div className="w-10 h-10 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-lg">
                    🏢
                  </div>
                </div>
                <p className="text-3xl sm:text-4xl font-black text-slate-900 mt-3">
                  {dashboard.total_ngos ?? 0}
                </p>
                <p className="text-xs text-slate-500 mt-1 group-hover:text-blue-700 transition-colors">
                  Charities, orphanages, and community kitchens →
                </p>
              </Link>
            </div>
          </div>

          {/* Section 3: Food Rescue & Operational Metrics */}
          <div className="space-y-4">
            <div>
              <h2 className="text-lg font-black text-slate-900 tracking-tight">
                Food Rescue Operations Overview
              </h2>
              <p className="text-xs text-slate-500">
                Surplus food listings, claims, and verified handover executions
              </p>
            </div>

            <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-4">
              {/* Total Food Listings */}
              <Link
                to="/admin/food-listings"
                className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Total Listings</span>
                  <span className="text-sm">🍲</span>
                </div>
                <p className="text-3xl font-black text-slate-900 mt-2">
                  {dashboard.total_food_listings ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium group-hover:text-emerald-700 transition-colors">
                  Open listing directory →
                </p>
              </Link>

              {/* Active Listings */}
              <Link
                to="/admin/food-listings?status=available"
                className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs hover:border-emerald-300 hover:shadow-md transition-all group"
              >
                <div className="flex items-center justify-between">
                  <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Active Listings</span>
                  <span className="text-sm">⚡</span>
                </div>
                <p className="text-3xl font-black text-emerald-700 mt-2">
                  {dashboard.active_food_listings ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium group-hover:text-emerald-700 transition-colors">
                  Available for claims →
                </p>
              </Link>

              {/* Total Donation Requests */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Donation Requests</span>
                <p className="text-3xl font-black text-slate-900 mt-2">
                  {dashboard.total_donation_requests ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium">Claims submitted by NGOs</p>
              </div>

              {/* Pending Requests */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Pending Claims</span>
                <p className="text-3xl font-black text-amber-600 mt-2">
                  {dashboard.pending_donation_requests ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium">Awaiting donor confirmation</p>
              </div>

              {/* Completed Pickups */}
              <div className="bg-white p-5 rounded-2xl border border-slate-200/80 shadow-xs">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">Completed Pickups</span>
                <p className="text-3xl font-black text-emerald-700 mt-2">
                  {dashboard.completed_pickups ?? 0}
                </p>
                <p className="text-[11px] text-slate-400 mt-1 font-medium">OTP verified handovers</p>
              </div>
            </div>
          </div>

          {/* Section 4: Admin Hubs Navigation */}
          <div className="bg-slate-50 p-6 sm:p-8 rounded-3xl border border-slate-200/80 space-y-4">
            <h2 className="text-lg font-black text-slate-900 tracking-tight">
              Operational Hubs
            </h2>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
              <Link
                to="/admin/users"
                className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-purple-300 hover:shadow-md transition-all group flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center text-lg mb-3">
                    👥
                  </div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                    User Management Directory
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Verify pending accounts, inspect donor & NGO profiles, suspend or reactivate access, and enforce safety standards.
                  </p>
                </div>
                <span className="text-xs font-bold text-purple-700 mt-4 block">
                  Manage Users →
                </span>
              </Link>

              <Link
                to="/admin/food-listings"
                className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-purple-300 hover:shadow-md transition-all group flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center text-lg mb-3">
                    🛡️
                  </div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                    Food Listing Moderation
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Inspect food donation items, enforce safety compliance, review flagged listings, and delist non-compliant posts.
                  </p>
                </div>
                <span className="text-xs font-bold text-purple-700 mt-4 block">
                  Moderate Listings →
                </span>
              </Link>

              <Link
                to="/admin/reports"
                className="bg-white p-5 rounded-2xl border border-slate-200 hover:border-purple-300 hover:shadow-md transition-all group flex flex-col justify-between"
              >
                <div>
                  <div className="w-10 h-10 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center text-lg mb-3">
                    📊
                  </div>
                  <h3 className="text-base font-bold text-slate-900 group-hover:text-purple-700 transition-colors">
                    Reports & Impact Analytics
                  </h3>
                  <p className="text-xs text-slate-500 mt-1 leading-relaxed">
                    Explore monthly donation trends, category volumes, pickup turnaround rates, and top contributing organizations.
                  </p>
                </div>
                <span className="text-xs font-bold text-purple-700 mt-4 block">
                  View Reports →
                </span>
              </Link>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminDashboardPage;
