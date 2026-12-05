import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import ngoService from '../../services/ngoService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

export const NgoDashboardPage = () => {
  const { user, profile } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState({
    totalRequests: 0,
    pendingRequests: 0,
    approvedRequests: 0,
    completedPickups: 0,
    availableSurplusCount: 0,
    recentRequests: [],
    upcomingPickups: [],
    recentNotifications: [],
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await ngoService.getDashboardSummary();
      setData(summary);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load NGO dashboard metrics. Please check your connection and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const ngoName = profile?.ngo_name || user?.full_name || 'Non-Profit Partner';
  const contactPerson = profile?.contact_person || user?.full_name;
  const userStatus = user?.status || 'pending';

  const getStatusBadge = (status) => {
    switch (status?.toLowerCase()) {
      case 'approved':
      case 'completed':
        return (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 capitalize">
            {status}
          </span>
        );
      case 'pending':
      case 'scheduled':
        return (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 capitalize">
            {status}
          </span>
        );
      case 'rejected':
      case 'cancelled':
      case 'failed':
      case 'expired':
        return (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 capitalize">
            {status}
          </span>
        );
      default:
        return (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 capitalize">
            {status || 'Unknown'}
          </span>
        );
    }
  };

  const formatDate = (isoString) => {
    if (!isoString) return 'N/A';
    try {
      const d = new Date(isoString);
      return d.toLocaleDateString(undefined, {
        month: 'short',
        day: 'numeric',
        hour: '2-digit',
        minute: '2-digit',
      });
    } catch {
      return isoString;
    }
  };

  return (
    <div className="space-y-8 max-w-7xl mx-auto pb-12">
      {/* 1. Welcome Section */}
      <div className="bg-gradient-to-r from-emerald-900 via-teal-900 to-slate-900 text-white rounded-3xl p-6 sm:p-8 shadow-xs relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:12px_12px]" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-800/80 text-amber-300 text-xs font-bold uppercase tracking-wider border border-emerald-600/30">
              <span>🤝</span> Verified NGO Portal
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight">
              Welcome, {ngoName}!
            </h1>
            <p className="text-sm text-emerald-100/90 max-w-xl leading-relaxed">
              {contactPerson && (
                <span>
                  Contact: <strong className="text-white">{contactPerson}</strong> •{' '}
                </span>
              )}
              Serving community food relief. Browse available surplus food, track claim approvals, and coordinate collections.
            </p>

            <div className="flex items-center gap-2 pt-1 text-xs text-emerald-200/80">
              <span>Account Status:</span>
              <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold capitalize ${
                  userStatus === 'verified'
                    ? 'bg-emerald-400/20 text-emerald-300 border border-emerald-400/30'
                    : 'bg-amber-400/20 text-amber-300 border border-amber-400/30'
                }`}
              >
                <span
                  className={`w-1.5 h-1.5 rounded-full ${
                    userStatus === 'verified' ? 'bg-emerald-400' : 'bg-amber-400'
                  }`}
                />
                {userStatus}
              </span>
              {profile?.city && <span>• 📍 {profile.city}</span>}
              {profile?.beneficiary_capacity && (
                <span>• 👥 Capacity: {profile.beneficiary_capacity} people</span>
              )}
            </div>
          </div>

          {/* Quick Actions */}
          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
            <Link
              to="/ngo/browse-food"
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs sm:text-sm transition-all shadow-md flex items-center gap-1.5"
            >
              <span>🔍</span> Browse Surplus Food
            </Link>
            <Link
              to="/ngo/requests"
              className="px-5 py-2.5 bg-white/10 hover:bg-white/20 text-white font-semibold rounded-xl text-xs sm:text-sm transition-all border border-white/20 flex items-center gap-1.5 backdrop-blur-xs"
            >
              <span>📋</span> My Requests
            </Link>
          </div>
        </div>
      </div>

      {/* Main Loading / Error Feedback */}
      {loading ? (
        <div className="py-20 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200">
          <LoadingSpinner size="lg" color="emerald" />
          <p className="text-sm font-medium text-slate-500">Loading your NGO dashboard metrics...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-white rounded-3xl border border-slate-200 shadow-xs">
          <ErrorMessage message={error} retry={loadDashboard} />
        </div>
      ) : (
        <>
          {/* 2. Summary Metric Cards */}
          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4 sm:gap-6">
            {/* Card 1: Total Requests */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Total Requests
                </span>
                <span className="w-9 h-9 rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-lg">
                  📋
                </span>
              </div>
              <p className="text-3xl sm:text-4xl font-black text-slate-900 mt-3">
                {data.totalRequests}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>Submitted donation claims</span>
                <Link to="/ngo/requests" className="font-semibold text-emerald-700 hover:underline">
                  View all →
                </Link>
              </div>
            </div>

            {/* Card 2: Pending Requests */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Pending Review
                </span>
                <span className="w-9 h-9 rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center text-lg">
                  ⏳
                </span>
              </div>
              <p className="text-3xl sm:text-4xl font-black text-amber-600 mt-3">
                {data.pendingRequests}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>Awaiting donor action</span>
                <Link to="/ngo/requests" className="font-semibold text-amber-700 hover:underline">
                  Track →
                </Link>
              </div>
            </div>

            {/* Card 3: Approved Requests */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Approved Claims
                </span>
                <span className="w-9 h-9 rounded-xl bg-emerald-50 text-emerald-700 flex items-center justify-center text-lg">
                  ✅
                </span>
              </div>
              <p className="text-3xl sm:text-4xl font-black text-emerald-600 mt-3">
                {data.approvedRequests}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>Ready for collection</span>
                <Link to="/ngo/pickups" className="font-semibold text-emerald-700 hover:underline">
                  Pickups →
                </Link>
              </div>
            </div>

            {/* Card 4: Completed Pickups */}
            <div className="bg-white p-6 rounded-3xl border border-slate-200/80 shadow-xs hover:shadow-md transition-shadow">
              <div className="flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wider text-slate-400">
                  Completed Pickups
                </span>
                <span className="w-9 h-9 rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center text-lg">
                  🚚
                </span>
              </div>
              <p className="text-3xl sm:text-4xl font-black text-slate-900 mt-3">
                {data.completedPickups}
              </p>
              <div className="mt-2 flex items-center justify-between text-xs text-slate-500">
                <span>Successfully rescued</span>
                <Link to="/ngo/pickups" className="font-semibold text-purple-700 hover:underline">
                  History →
                </Link>
              </div>
            </div>
          </div>

          {/* Quick Notice Banner if Available Surplus Food Exists */}
          {data.availableSurplusCount > 0 && (
            <div className="p-4 rounded-2xl bg-amber-50 border border-amber-200/80 text-amber-900 text-xs sm:text-sm flex flex-col sm:flex-row sm:items-center justify-between gap-3 shadow-xs">
              <div className="flex items-center gap-2.5">
                <span className="text-xl">🍲</span>
                <div>
                  <strong className="font-bold">
                    {data.availableSurplusCount} active food donation{data.availableSurplusCount === 1 ? '' : 's'} available!
                  </strong>
                  <p className="text-xs text-amber-800">
                    Donors in your zone have listed surplus meals ready for rescue.
                  </p>
                </div>
              </div>
              <Link
                to="/ngo/browse-food"
                className="px-4 py-1.5 rounded-xl bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold text-xs transition-colors self-start sm:self-auto shadow-2xs"
              >
                Browse Now
              </Link>
            </div>
          )}

          {/* 3. Recent Activity Grid */}
          <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
            {/* Column 1 & 2: Recent Donation Requests & Upcoming Pickups */}
            <div className="lg:col-span-2 space-y-6">
              {/* Recent Donation Requests */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <span>📋</span> Recent Donation Requests
                  </h3>
                  <Link
                    to="/ngo/requests"
                    className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
                  >
                    View All
                  </Link>
                </div>

                {data.recentRequests.length === 0 ? (
                  <EmptyState
                    title="No donation requests yet"
                    description="Browse available surplus food listings and submit your first claim request."
                    icon={
                      <div className="w-12 h-12 mx-auto rounded-xl bg-blue-50 text-blue-700 flex items-center justify-center text-2xl">
                        📋
                      </div>
                    }
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.recentRequests.map((req) => (
                      <div
                        key={req.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm truncate">
                              {req.listing_title || req.food_listing?.title || 'Food Donation'}
                            </span>
                            {getStatusBadge(req.status)}
                          </div>
                          <p className="text-xs text-slate-500 truncate">
                            {req.donor_organization_name && (
                              <span>From: <strong>{req.donor_organization_name}</strong> • </span>
                            )}
                            Requested: <strong className="text-slate-700">{req.requested_quantity} {req.listing_unit || req.food_listing?.unit || 'units'}</strong> • {formatDate(req.created_at)}
                          </p>
                        </div>

                        <Link
                          to="/ngo/requests"
                          className="text-xs font-semibold px-3 py-1.5 rounded-lg bg-slate-50 hover:bg-slate-100 text-slate-700 border border-slate-200 self-start sm:self-auto shrink-0"
                        >
                          Details
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Upcoming Scheduled Pickups */}
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <span>🚚</span> Upcoming Scheduled Pickups
                  </h3>
                  <Link
                    to="/ngo/pickups"
                    className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
                  >
                    View All
                  </Link>
                </div>

                {data.upcomingPickups.length === 0 ? (
                  <EmptyState
                    title="No scheduled pickups right now"
                    description="When donors approve your requests and schedule collection windows, they will appear here."
                    icon={
                      <div className="w-12 h-12 mx-auto rounded-xl bg-purple-50 text-purple-700 flex items-center justify-center text-2xl">
                        🚚
                      </div>
                    }
                  />
                ) : (
                  <div className="divide-y divide-slate-100">
                    {data.upcomingPickups.map((p) => (
                      <div
                        key={p.id}
                        className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
                      >
                        <div className="space-y-1 min-w-0">
                          <div className="flex items-center gap-2">
                            <span className="font-bold text-slate-900 text-sm truncate">
                              {p.food_listing?.title || 'Collection Item'}
                            </span>
                            {getStatusBadge(p.status)}
                          </div>
                          <p className="text-xs text-slate-500">
                            🗓️ Scheduled: <strong className="text-slate-800">{formatDate(p.scheduled_pickup_time)}</strong>
                            {p.food_listing?.pickup_address && (
                              <span className="block truncate text-slate-600 mt-0.5">
                                📍 {p.food_listing.pickup_address}
                              </span>
                            )}
                          </p>
                        </div>

                        <Link
                          to="/ngo/pickups"
                          className="text-xs font-bold px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 border border-emerald-200 self-start sm:self-auto shrink-0"
                        >
                          Collection Info
                        </Link>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Column 3: Live Alerts & Notifications Feed */}
            <div className="space-y-6">
              <div className="bg-white rounded-3xl border border-slate-200/80 p-6 shadow-xs space-y-4">
                <div className="flex items-center justify-between border-b border-slate-100 pb-3">
                  <h3 className="text-base font-bold text-slate-900 flex items-center gap-2">
                    <span>🔔</span> Recent Notifications
                  </h3>
                  <Link
                    to="/ngo/notifications"
                    className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
                  >
                    View All
                  </Link>
                </div>

                {data.recentNotifications.length === 0 ? (
                  <EmptyState
                    title="No notifications yet"
                    description="You are caught up on all platform alerts and updates."
                    icon={
                      <div className="w-12 h-12 mx-auto rounded-xl bg-amber-50 text-amber-700 flex items-center justify-center text-2xl">
                        🔔
                      </div>
                    }
                  />
                ) : (
                  <div className="space-y-3">
                    {data.recentNotifications.map((n) => (
                      <div
                        key={n.id}
                        className={`p-3.5 rounded-2xl border text-xs space-y-1 transition-colors ${
                          !n.is_read
                            ? 'bg-emerald-50/50 border-emerald-200 ring-1 ring-emerald-500/10'
                            : 'bg-slate-50/70 border-slate-200'
                        }`}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="font-bold text-slate-900 truncate">{n.title}</span>
                          <span className="text-[10px] text-slate-400 shrink-0">
                            {formatDate(n.created_at)}
                          </span>
                        </div>
                        <p className="text-slate-600 line-clamp-2 leading-relaxed">
                          {n.message}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {/* Quick Info Capsule */}
              <div className="bg-slate-900 text-white rounded-3xl p-6 shadow-xs space-y-3 text-xs leading-relaxed">
                <div className="flex items-center gap-2 font-bold text-amber-400 text-sm">
                  <span>🛡️</span> Food Safety & Verification
                </div>
                <p className="text-slate-300">
                  When arriving for scheduled pickups, provide your designated OTP to the donor upon collection. Verify the safe food handling checklist before distribution to beneficiaries.
                </p>
              </div>
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default NgoDashboardPage;
