import React, { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import { ACCOUNT_STATUS, ROLES } from '../../utils/constants';

export const AccountStatusPage = () => {
  const { user, profile, logout, fetchCurrentUser } = useAuth();
  const navigate = useNavigate();

  const [refreshing, setRefreshing] = useState(false);
  const [feedbackNotice, setFeedbackNotice] = useState(null);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const handleRefreshStatus = async () => {
    setRefreshing(true);
    setFeedbackNotice(null);
    try {
      const updatedUser = await fetchCurrentUser();
      if (updatedUser?.status === ACCOUNT_STATUS.VERIFIED) {
        setFeedbackNotice({
          type: 'success',
          text: 'Congratulations! Your account has been verified by the administrator. You now have full access.',
        });
      } else {
        setFeedbackNotice({
          type: 'info',
          text: `Status check complete: Your account is currently "${updatedUser?.status || user?.status}". Review is still in progress.`,
        });
      }
    } catch {
      setFeedbackNotice({
        type: 'error',
        text: 'Unable to refresh account status at this moment. Please check your internet connection.',
      });
    } finally {
      setRefreshing(false);
    }
  };

  const getDashboardPath = () => {
    if (!user) return '/login';
    if (user.role === ROLES.DONOR) return '/donor/dashboard';
    if (user.role === ROLES.NGO) return '/ngo/dashboard';
    if (user.role === ROLES.ADMIN) return '/admin/dashboard';
    return '/';
  };

  const getStatusConfig = () => {
    switch (user?.status) {
      case ACCOUNT_STATUS.VERIFIED:
        return {
          icon: '✅',
          title: 'Account Verified & Active',
          badgeColor: 'bg-emerald-100 text-emerald-800 border-emerald-300',
          textColor: 'text-emerald-900',
          message:
            'Your organization has been officially verified by platform administrators. You have complete operational access to surplus donation and collection workflows.',
          isVerified: true,
        };
      case ACCOUNT_STATUS.PENDING:
        return {
          icon: '⏳',
          title: 'Account Verification In Progress',
          badgeColor: 'bg-amber-100 text-amber-800 border-amber-300',
          textColor: 'text-amber-900',
          message:
            'Thank you for registering with FoodBridge. Our platform administration team is reviewing your organizational details and verification credentials. Once verified, all surplus listing and collection tools will be unlocked.',
          note: 'Verification typically takes between 24 and 48 business hours.',
          canRefresh: true,
        };
      case ACCOUNT_STATUS.SUSPENDED:
        return {
          icon: '⚠️',
          title: 'Account Temporarily Suspended',
          badgeColor: 'bg-rose-100 text-rose-800 border-rose-300',
          textColor: 'text-rose-900',
          message:
            'Your FoodBridge account has been temporarily suspended by an administrator due to account review, safety compliance, or inactivity. Operational features are not available while suspended.',
          note: 'Please contact platform administration if you believe this suspension is in error.',
        };
      case ACCOUNT_STATUS.REJECTED:
        return {
          icon: '❌',
          title: 'Registration Verification Declined',
          badgeColor: 'bg-red-100 text-red-800 border-red-300',
          textColor: 'text-red-900',
          message:
            'Platform administrators were unable to verify your registration documents against official public records. Access to donation and claiming operations is restricted.',
          note: 'You may contact support or re-register ensuring all business numbers and license IDs match government documentation.',
        };
      default:
        return {
          icon: 'ℹ️',
          title: 'Account Status: ' + (user?.status || 'Unknown'),
          badgeColor: 'bg-slate-100 text-slate-800 border-slate-300',
          textColor: 'text-slate-900',
          message: 'Your account status is currently being checked.',
          note: 'Please contact support if you need assistance.',
        };
    }
  };

  const statusConfig = getStatusConfig();
  const orgName = profile?.organization_name || profile?.ngo_name || null;
  const orgIdentifier = profile?.registration_number || profile?.fssai_license_no || null;
  const isDonor = user?.role === ROLES.DONOR;

  return (
    <div className="min-h-[75vh] flex items-center justify-center px-4 py-12 bg-slate-50">
      <div className="max-w-xl w-full bg-white rounded-3xl border border-slate-200 p-8 sm:p-10 shadow-sm space-y-6">
        {/* Status Header */}
        <div className="text-center space-y-3">
          <div className="w-16 h-16 rounded-2xl bg-slate-100 flex items-center justify-center text-3xl mx-auto border border-slate-200">
            {statusConfig.icon}
          </div>

          <span
            className={`inline-block text-xs uppercase font-bold px-3 py-1 rounded-full border ${statusConfig.badgeColor}`}
          >
            Status: {user?.status || 'Pending'}
          </span>

          <h1 className={`text-2xl font-black tracking-tight ${statusConfig.textColor}`}>
            {statusConfig.title}
          </h1>

          <p className="text-sm text-slate-600 leading-relaxed max-w-md mx-auto">
            {statusConfig.message}
          </p>
        </div>

        {/* Live Feedback Notice */}
        {feedbackNotice && (
          <div
            className={`p-3 rounded-xl border text-xs text-center font-medium ${
              feedbackNotice.type === 'success'
                ? 'bg-emerald-50 text-emerald-800 border-emerald-200'
                : feedbackNotice.type === 'error'
                ? 'bg-rose-50 text-rose-800 border-rose-200'
                : 'bg-blue-50 text-blue-800 border-blue-200'
            }`}
          >
            {feedbackNotice.text}
          </div>
        )}

        {/* Organization / User Details Card */}
        <div className="bg-slate-50 border border-slate-200 rounded-2xl p-4 text-xs space-y-2.5 text-slate-700">
          <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400 mb-1">
            Registered Account Record
          </p>

          <div className="flex justify-between border-b border-slate-100 pb-1.5">
            <span className="font-semibold text-slate-500">Contact Name:</span>
            <span className="font-bold text-slate-800">{user?.full_name || 'N/A'}</span>
          </div>

          <div className="flex justify-between border-b border-slate-100 pb-1.5">
            <span className="font-semibold text-slate-500">Official Email:</span>
            <span className="font-mono text-slate-800">{user?.email || 'N/A'}</span>
          </div>

          <div className="flex justify-between border-b border-slate-100 pb-1.5">
            <span className="font-semibold text-slate-500">Platform Role:</span>
            <span className="uppercase font-bold text-emerald-700">{user?.role || 'User'}</span>
          </div>

          {orgName && (
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="font-semibold text-slate-500">Organization:</span>
              <span className="font-bold text-slate-800">{orgName}</span>
            </div>
          )}

          {orgIdentifier && (
            <div className="flex justify-between border-b border-slate-100 pb-1.5">
              <span className="font-semibold text-slate-500">
                {isDonor ? 'FSSAI License:' : 'Reg Number:'}
              </span>
              <span className="font-mono text-slate-800">{orgIdentifier}</span>
            </div>
          )}

          {profile?.city && (
            <div className="flex justify-between">
              <span className="font-semibold text-slate-500">Operational City:</span>
              <span className="font-medium text-slate-800">{profile.city}</span>
            </div>
          )}
        </div>

        {/* Informational Guidance Note */}
        {statusConfig.note && (
          <div className="p-3 bg-amber-50/70 rounded-xl border border-amber-200 text-amber-900 text-xs text-center font-medium">
            {statusConfig.note}
          </div>
        )}

        {/* Action Buttons */}
        <div className="space-y-3 pt-2">
          {statusConfig.isVerified ? (
            <button
              onClick={() => navigate(getDashboardPath())}
              className="w-full py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-sm transition-colors shadow-xs"
            >
              Enter {user?.role?.toUpperCase()} Dashboard →
            </button>
          ) : (
            <div className="flex flex-col sm:flex-row gap-3">
              {statusConfig.canRefresh && (
                <button
                  type="button"
                  onClick={handleRefreshStatus}
                  disabled={refreshing}
                  className="flex-1 py-3 px-4 bg-emerald-700 hover:bg-emerald-800 text-white font-bold rounded-xl text-xs transition-colors shadow-xs flex items-center justify-center gap-2 disabled:opacity-60"
                >
                  {refreshing ? (
                    <>
                      <LoadingSpinner size="sm" color="white" />
                      <span>Checking Status...</span>
                    </>
                  ) : (
                    '↻ Check Verification Status'
                  )}
                </button>
              )}

              <button
                type="button"
                onClick={handleLogout}
                className="py-3 px-6 bg-slate-100 hover:bg-slate-200 text-slate-700 font-bold rounded-xl text-xs transition-colors border border-slate-200"
              >
                Sign Out
              </button>
            </div>
          )}

          <div className="text-center pt-2">
            <Link to="/" className="text-xs text-slate-500 hover:text-emerald-700 font-medium">
              ← Return to FoodBridge Public Homepage
            </Link>
          </div>
        </div>
      </div>
    </div>
  );
};

export default AccountStatusPage;
