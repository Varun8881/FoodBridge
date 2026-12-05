import React, { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import donorService from '../../services/donorService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

export const DonorDashboardPage = () => {
  const { user, profile } = useAuth();

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [data, setData] = useState({
    totalListings: 0,
    activeListings: 0,
    pendingRequests: 0,
    approvedRequests: 0,
    completedPickups: 0,
    recentRequests: [],
    upcomingPickups: [],
    recentNotifications: [],
  });

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const summary = await donorService.getDashboardSummary();
      setData(summary);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load donor dashboard metrics. Please check your connection and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  const orgName = profile?.organization_name || user?.full_name || 'Food Donor';
  const orgType = profile?.donor_type || profile?.org_type || 'Food Establishment';

  const getStatusBadge = (status) => {
    switch (status) {
      case 'available':
      case 'approved':
      case 'completed':
        return (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-emerald-100 text-emerald-800 border border-emerald-200 capitalize">
            {status}
          </span>
        );
      case 'pending':
      case 'pending_confirmation':
      case 'scheduled':
        return (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-amber-100 text-amber-800 border border-amber-200 capitalize">
            {status.replace('_', ' ')}
          </span>
        );
      case 'rejected':
      case 'cancelled':
      case 'expired':
        return (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-rose-100 text-rose-800 border border-rose-200 capitalize">
            {status}
          </span>
        );
      default:
        return (
          <span className="text-[11px] font-bold px-2.5 py-0.5 rounded-full bg-slate-100 text-slate-700 border border-slate-200 capitalize">
            {status}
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
    <div className="space-y-8">
      {/* Welcome Banner */}
      <div className="bg-gradient-to-r from-emerald-900 via-emerald-800 to-teal-900 text-white rounded-3xl p-6 sm:p-8 shadow-sm relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-1/3 opacity-10 bg-[radial-gradient(#ffffff_1px,transparent_1px)] [background-size:12px_12px]" />
        <div className="relative z-10 flex flex-col md:flex-row md:items-center justify-between gap-6">
          <div className="space-y-2">
            <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-emerald-700/60 text-amber-300 text-xs font-bold uppercase tracking-wider border border-emerald-500/30">
              <span>🍲</span> Donor Portal • Verified Dashboard
            </div>
            <h1 className="text-2xl sm:text-3xl lg:text-4xl font-black tracking-tight">
              Welcome back, {orgName}!
            </h1>
            <p className="text-sm text-emerald-100/90 max-w-xl leading-relaxed">
              Managing surplus food rescue for <strong className="text-white">{orgName}</strong> ({orgType}). Track active listings, review incoming NGO requests, and coordinate OTP-verified handovers.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 self-start md:self-auto">
            <Link
              to="/donor/listings"
              className="px-5 py-2.5 bg-amber-500 hover:bg-amber-400 text-slate-950 font-bold rounded-xl text-xs sm:text-sm transition-all shadow-md flex items-center gap-1.5"
            >
              <span>+</span>
              <span>Publish Food Listing</span>
            </Link>
            <Link
              to="/donor/profile"
              className="px-4 py-2.5 bg-emerald-700/70 hover:bg-emerald-700 text-white font-semibold rounded-xl text-xs sm:text-sm transition-all border border-emerald-400/30"
            >
              Organization Profile
            </Link>
          </div>
        </div>
      </div>

      {error && (
        <ErrorMessage
          message={error}
          onDismiss={() => setError(null)}
          action={
            <button
              onClick={loadDashboard}
              className="text-xs font-bold underline hover:text-rose-900 ml-2"
            >
              Retry Loading
            </button>
          }
        />
      )}

      {/* Summary Metrics Cards */}
      <div className="grid grid-cols-2 lg:grid-cols-5 gap-4 sm:gap-6">
        {/* Card 1: Total Listings */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Total Listings
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center text-base">
              📦
            </span>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-black text-slate-900">
              {loading ? <LoadingSpinner size="sm" /> : data.totalListings}
            </p>
            <Link
              to="/donor/listings"
              className="text-xs text-emerald-700 font-semibold hover:underline inline-block mt-1"
            >
              View Listings →
            </Link>
          </div>
        </div>

        {/* Card 2: Active Available Listings */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Active Available
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center text-base">
              🍲
            </span>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-black text-emerald-700">
              {loading ? <LoadingSpinner size="sm" /> : data.activeListings}
            </p>
            <span className="text-xs text-slate-500 font-medium inline-block mt-1">
              Ready for NGO claim
            </span>
          </div>
        </div>

        {/* Card 3: Pending Requests */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Pending Claims
            </span>
            <span className="w-8 h-8 rounded-lg bg-amber-50 text-amber-700 flex items-center justify-center text-base">
              📥
            </span>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-black text-amber-600">
              {loading ? <LoadingSpinner size="sm" /> : data.pendingRequests}
            </p>
            <Link
              to="/donor/requests"
              className="text-xs text-amber-700 font-semibold hover:underline inline-block mt-1"
            >
              Review Claims →
            </Link>
          </div>
        </div>

        {/* Card 4: Approved Requests */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Approved Claims
            </span>
            <span className="w-8 h-8 rounded-lg bg-blue-50 text-blue-700 flex items-center justify-center text-base">
              🤝
            </span>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-black text-blue-700">
              {loading ? <LoadingSpinner size="sm" /> : data.approvedRequests}
            </p>
            <span className="text-xs text-slate-500 font-medium inline-block mt-1">
              Awaiting collection
            </span>
          </div>
        </div>

        {/* Card 5: Completed Pickups */}
        <div className="bg-white p-5 sm:p-6 rounded-2xl border border-slate-200 shadow-xs flex flex-col justify-between col-span-2 sm:col-span-1">
          <div className="flex items-center justify-between">
            <span className="text-[11px] font-bold text-slate-400 uppercase tracking-wider">
              Rescues Done
            </span>
            <span className="w-8 h-8 rounded-lg bg-emerald-50 text-emerald-700 flex items-center justify-center text-base">
              🚚
            </span>
          </div>
          <div className="mt-4">
            <p className="text-3xl font-black text-emerald-800">
              {loading ? <LoadingSpinner size="sm" /> : data.completedPickups}
            </p>
            <Link
              to="/donor/pickups"
              className="text-xs text-emerald-700 font-semibold hover:underline inline-block mt-1"
            >
              Pickup History →
            </Link>
          </div>
        </div>
      </div>

      {/* Main Content Grid: Activity Feeds */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Column (8 cols): Recent Requests & Upcoming Pickups */}
        <div className="lg:col-span-8 space-y-8">
          {/* Section: Recent Donation Requests */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Recent Donation Requests
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Incoming claim requests from verified charities
                </p>
              </div>
              <Link
                to="/donor/requests"
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
              >
                View All Requests ({data.pendingRequests + data.approvedRequests}) →
              </Link>
            </div>

            <div className="mt-4">
              {loading ? (
                <div className="py-12 flex items-center justify-center">
                  <LoadingSpinner size="md" />
                </div>
              ) : data.recentRequests.length === 0 ? (
                <EmptyState
                  icon="📥"
                  title="No Donation Requests Received Yet"
                  description="When verified NGOs request portions from your published food listings, they will appear here for review and OTP authorization."
                  action={
                    <Link
                      to="/donor/listings"
                      className="px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs transition-colors"
                    >
                      Check Your Food Listings
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.recentRequests.map((req) => (
                    <div
                      key={req.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 rounded-xl px-2 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-800">
                            {req.listing_title || req.food_listing?.title || `Request #${req.id}`}
                          </span>
                          {getStatusBadge(req.status)}
                        </div>
                        <p className="text-xs text-slate-500">
                          NGO:{' '}
                          <strong className="text-slate-700">
                            {req.ngo_organization_name || 'Verified Charity'}
                          </strong>{' '}
                          {req.ngo_city && `(${req.ngo_city})`} • Requested:{' '}
                          <span className="font-bold text-emerald-700">
                            {req.requested_quantity} {req.listing_unit || req.food_listing?.unit || 'units'}
                          </span>
                        </p>
                      </div>

                      <div className="flex items-center gap-3 self-start sm:self-auto">
                        <span className="text-[11px] text-slate-400">
                          {formatDate(req.created_at)}
                        </span>
                        <Link
                          to="/donor/requests"
                          className="px-3 py-1.5 rounded-lg bg-slate-100 hover:bg-emerald-50 text-slate-700 hover:text-emerald-800 text-xs font-bold transition-colors"
                        >
                          Review →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Section: Scheduled & Upcoming Pickups */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 sm:p-8">
            <div className="flex items-center justify-between pb-4 border-b border-slate-100">
              <div>
                <h2 className="text-lg font-black text-slate-900 tracking-tight">
                  Upcoming & Active Pickups
                </h2>
                <p className="text-xs text-slate-500 mt-0.5">
                  Scheduled collection handovers and OTP validation
                </p>
              </div>
              <Link
                to="/donor/pickups"
                className="text-xs font-bold text-emerald-700 hover:text-emerald-800 hover:underline"
              >
                View All Pickups →
              </Link>
            </div>

            <div className="mt-4">
              {loading ? (
                <div className="py-12 flex items-center justify-center">
                  <LoadingSpinner size="md" />
                </div>
              ) : data.upcomingPickups.length === 0 ? (
                <EmptyState
                  icon="🚚"
                  title="No Scheduled Pickups"
                  description="When you approve a donation request, a pickup record is atomically created here with a unique handover OTP."
                  action={
                    <Link
                      to="/donor/requests"
                      className="px-4 py-2 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors"
                    >
                      Review Donation Requests
                    </Link>
                  }
                />
              ) : (
                <div className="divide-y divide-slate-100">
                  {data.upcomingPickups.map((pickup) => (
                    <div
                      key={pickup.id}
                      className="py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-3 hover:bg-slate-50/50 rounded-xl px-2 transition-colors"
                    >
                      <div className="space-y-1">
                        <div className="flex items-center gap-2">
                          <span className="font-bold text-sm text-slate-800">
                            {pickup.food_listing?.title || `Pickup #${pickup.id}`}
                          </span>
                          {getStatusBadge(pickup.status)}
                        </div>
                        <p className="text-xs text-slate-500">
                          Collector:{' '}
                          <strong className="text-slate-700">
                            {pickup.ngo_organization_name || 'NGO Partner'}
                          </strong>{' '}
                          • Quantity:{' '}
                          <span className="font-bold text-emerald-700">
                            {pickup.donation_request?.requested_quantity || 'N/A'}{' '}
                            {pickup.food_listing?.unit || 'units'}
                          </span>
                        </p>
                        {pickup.scheduled_pickup_time && (
                          <p className="text-[11px] text-amber-700 font-medium">
                            🕒 Scheduled for: {formatDate(pickup.scheduled_pickup_time)}
                          </p>
                        )}
                      </div>

                      <div className="flex items-center gap-2 self-start sm:self-auto">
                        <Link
                          to="/donor/pickups"
                          className="px-3 py-1.5 rounded-lg bg-emerald-50 hover:bg-emerald-100 text-emerald-800 text-xs font-bold transition-colors"
                        >
                          Manage Handover →
                        </Link>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Right Column (4 cols): Quick Actions & Recent Notifications */}
        <div className="lg:col-span-4 space-y-8">
          {/* Quick Action Center */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-4">
            <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
              Quick Operations
            </h3>

            <div className="space-y-2.5">
              <Link
                to="/donor/listings"
                className="flex items-center justify-between p-3.5 rounded-2xl bg-emerald-50/60 hover:bg-emerald-50 border border-emerald-100 text-emerald-900 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">🍲</span>
                  <div>
                    <p className="text-xs font-bold">Publish Food Listing</p>
                    <p className="text-[11px] text-emerald-700/80">List fresh surplus meals</p>
                  </div>
                </div>
                <span className="text-sm group-hover:translate-x-1 transition-transform">→</span>
              </Link>

              <Link
                to="/donor/requests"
                className="flex items-center justify-between p-3.5 rounded-2xl bg-amber-50/60 hover:bg-amber-50 border border-amber-100 text-amber-900 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">📥</span>
                  <div>
                    <p className="text-xs font-bold">Approve NGO Claims</p>
                    <p className="text-[11px] text-amber-700/80">
                      {data.pendingRequests} claim(s) awaiting review
                    </p>
                  </div>
                </div>
                <span className="text-sm group-hover:translate-x-1 transition-transform">→</span>
              </Link>

              <Link
                to="/donor/pickups"
                className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">🚚</span>
                  <div>
                    <p className="text-xs font-bold">Pickup & Handover</p>
                    <p className="text-[11px] text-slate-500">Provide OTP verification</p>
                  </div>
                </div>
                <span className="text-sm group-hover:translate-x-1 transition-transform">→</span>
              </Link>

              <Link
                to="/donor/profile"
                className="flex items-center justify-between p-3.5 rounded-2xl bg-slate-50 hover:bg-slate-100 border border-slate-200 text-slate-800 transition-all group"
              >
                <div className="flex items-center gap-3">
                  <span className="text-xl">🏢</span>
                  <div>
                    <p className="text-xs font-bold">Donor Profile</p>
                    <p className="text-[11px] text-slate-500">Update address & license</p>
                  </div>
                </div>
                <span className="text-sm group-hover:translate-x-1 transition-transform">→</span>
              </Link>
            </div>
          </div>

          {/* Recent Notifications Feed */}
          <div className="bg-white rounded-3xl border border-slate-200 shadow-xs p-6 space-y-4">
            <div className="flex items-center justify-between pb-3 border-b border-slate-100">
              <h3 className="text-sm font-bold uppercase tracking-wider text-slate-400">
                Recent Alerts
              </h3>
              <Link
                to="/donor/notifications"
                className="text-xs font-bold text-emerald-700 hover:underline"
              >
                All Alerts →
              </Link>
            </div>

            {loading ? (
              <div className="py-6 flex items-center justify-center">
                <LoadingSpinner size="sm" />
              </div>
            ) : data.recentNotifications.length === 0 ? (
              <p className="text-xs text-slate-400 text-center py-4">No recent notifications</p>
            ) : (
              <div className="space-y-3">
                {data.recentNotifications.map((notif) => (
                  <div
                    key={notif.id}
                    className={`p-3 rounded-2xl border text-xs space-y-1 transition-colors ${
                      notif.is_read
                        ? 'bg-slate-50/60 border-slate-100 text-slate-600'
                        : 'bg-emerald-50/50 border-emerald-100 text-slate-800 font-medium'
                    }`}
                  >
                    <div className="flex items-center justify-between">
                      <p className="font-bold text-slate-900">{notif.title}</p>
                      <span className="text-[10px] text-slate-400">
                        {formatDate(notif.created_at)}
                      </span>
                    </div>
                    <p className="text-[11px] text-slate-500 line-clamp-2 leading-relaxed">
                      {notif.message}
                    </p>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  );
};

export default DonorDashboardPage;
