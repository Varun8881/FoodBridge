import React, { useState, useEffect, useCallback } from 'react';
import { useSearchParams, Link } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import adminService, {
  ADMIN_USER_ROLES,
  ADMIN_USER_STATUSES,
} from '../../services/adminService';
import LoadingSpinner from '../../components/common/LoadingSpinner';
import ErrorMessage from '../../components/common/ErrorMessage';
import EmptyState from '../../components/common/EmptyState';

// Helper to format ISO date nicely
const formatDisplayDate = (isoString) => {
  if (!isoString) return '—';
  try {
    const d = new Date(isoString);
    if (isNaN(d.getTime())) return isoString;
    return d.toLocaleDateString(undefined, {
      year: 'numeric',
      month: 'short',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return isoString;
  }
};

// Helper for Role badges
const getRoleBadge = (role) => {
  switch (role?.toLowerCase()) {
    case 'donor':
      return {
        label: 'Food Donor',
        icon: '🍲',
        className: 'bg-amber-50 text-amber-800 border-amber-200',
      };
    case 'ngo':
      return {
        label: 'NGO Partner',
        icon: '🏢',
        className: 'bg-blue-50 text-blue-800 border-blue-200',
      };
    case 'admin':
      return {
        label: 'Administrator',
        icon: '🛡️',
        className: 'bg-purple-50 text-purple-800 border-purple-200',
      };
    default:
      return {
        label: role || 'Unknown',
        icon: '👤',
        className: 'bg-slate-50 text-slate-700 border-slate-200',
      };
  }
};

// Helper for Status badges
const getStatusBadge = (status) => {
  switch (status?.toLowerCase()) {
    case 'pending':
      return {
        label: 'Pending Review',
        className: 'bg-amber-100 text-amber-900 border-amber-200',
        dotClass: 'bg-amber-500 animate-pulse',
      };
    case 'verified':
      return {
        label: 'Verified',
        className: 'bg-emerald-100 text-emerald-800 border-emerald-200',
        dotClass: 'bg-emerald-500',
      };
    case 'suspended':
      return {
        label: 'Suspended',
        className: 'bg-rose-100 text-rose-800 border-rose-200',
        dotClass: 'bg-rose-500',
      };
    case 'rejected':
      return {
        label: 'Rejected',
        className: 'bg-slate-100 text-slate-700 border-slate-200',
        dotClass: 'bg-slate-400',
      };
    default:
      return {
        label: status || 'Unknown',
        className: 'bg-slate-100 text-slate-700 border-slate-200',
        dotClass: 'bg-slate-400',
      };
  }
};

export const AdminUsersPage = () => {
  const { user: currentAdmin } = useAuth();
  const [searchParams, setSearchParams] = useSearchParams();

  // Search & Filter State (synced from URL search params if present)
  const initialRole = searchParams.get('role') || '';
  const initialStatus = searchParams.get('status') || '';
  const initialSearch = searchParams.get('search') || '';
  const initialPage = Number(searchParams.get('page')) || 1;

  const [roleFilter, setRoleFilter] = useState(initialRole);
  const [statusFilter, setStatusFilter] = useState(initialStatus);
  const [searchInput, setSearchInput] = useState(initialSearch);
  const [activeSearch, setActiveSearch] = useState(initialSearch);
  const [page, setPage] = useState(initialPage);
  const [perPage] = useState(10);

  // User List State
  const [users, setUsers] = useState([]);
  const [totalPages, setTotalPages] = useState(1);
  const [totalItems, setTotalItems] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [successNotice, setSuccessNotice] = useState(null);

  // Detail Modal State
  const [detailUserId, setDetailUserId] = useState(null);
  const [detailUser, setDetailUser] = useState(null);
  const [detailLoading, setDetailLoading] = useState(false);
  const [detailError, setDetailError] = useState(null);

  // Action Confirmation Modal State
  // { type: 'verify' | 'reject' | 'suspend' | 'reactivate', user: targetUser }
  const [actionTarget, setActionTarget] = useState(null);
  const [actionReason, setActionReason] = useState('');
  const [actionLoading, setActionLoading] = useState(false);
  const [actionError, setActionError] = useState(null);

  // Sync state to URL search params
  const updateUrlParams = useCallback(
    (newRole, newStatus, newSearch, newPage) => {
      const params = {};
      if (newRole) params.role = newRole;
      if (newStatus) params.status = newStatus;
      if (newSearch) params.search = newSearch;
      if (newPage > 1) params.page = String(newPage);
      setSearchParams(params, { replace: true });
    },
    [setSearchParams]
  );

  // Fetch users list from GET /api/admin/users
  const fetchUsers = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const params = {
        page,
        per_page: perPage,
      };
      if (roleFilter) params.role = roleFilter;
      if (statusFilter) params.status = statusFilter;
      if (activeSearch) params.search = activeSearch;

      const data = await adminService.getUsers(params);
      setUsers(data.users || []);
      setTotalPages(data.pagination?.total_pages || 1);
      setTotalItems(data.pagination?.total_items || 0);
    } catch (err) {
      setError(
        err.response?.data?.message ||
          'Failed to load user directory. Please check your network and retry.'
      );
    } finally {
      setLoading(false);
    }
  }, [page, perPage, roleFilter, statusFilter, activeSearch]);

  useEffect(() => {
    fetchUsers();
  }, [fetchUsers]);

  // Handle Search Submission
  const handleSearchSubmit = (e) => {
    e.preventDefault();
    const cleanSearch = searchInput.trim();
    setActiveSearch(cleanSearch);
    setPage(1);
    updateUrlParams(roleFilter, statusFilter, cleanSearch, 1);
  };

  // Handle Role Filter Change
  const handleRoleChange = (e) => {
    const val = e.target.value;
    setRoleFilter(val);
    setPage(1);
    updateUrlParams(val, statusFilter, activeSearch, 1);
  };

  // Handle Status Filter Change
  const handleStatusChange = (e) => {
    const val = e.target.value;
    setStatusFilter(val);
    setPage(1);
    updateUrlParams(roleFilter, val, activeSearch, 1);
  };

  // Clear all filters
  const handleClearFilters = () => {
    setRoleFilter('');
    setStatusFilter('');
    setSearchInput('');
    setActiveSearch('');
    setPage(1);
    setSearchParams({}, { replace: true });
  };

  const hasActiveFilters = Boolean(roleFilter || statusFilter || activeSearch);

  // Fetch single user detail
  const handleOpenDetails = async (userId) => {
    setDetailUserId(userId);
    setDetailLoading(true);
    setDetailError(null);
    try {
      const data = await adminService.getUserDetails(userId);
      setDetailUser(data.user || null);
    } catch (err) {
      setDetailError(
        err.response?.data?.message || 'Failed to retrieve full user details.'
      );
    } finally {
      setDetailLoading(false);
    }
  };

  const handleCloseDetails = () => {
    setDetailUserId(null);
    setDetailUser(null);
    setDetailError(null);
  };

  // Open Action Confirmation Modal
  const handleInitiateAction = (actionType, targetUser) => {
    setActionTarget({ type: actionType, user: targetUser });
    setActionReason('');
    setActionError(null);
  };

  const handleCloseActionModal = () => {
    if (actionLoading) return;
    setActionTarget(null);
    setActionReason('');
    setActionError(null);
  };

  // Execute Action
  const handleConfirmAction = async () => {
    if (!actionTarget) return;
    const { type, user: targetUser } = actionTarget;
    setActionLoading(true);
    setActionError(null);

    try {
      let res;
      if (type === 'verify') {
        res = await adminService.verifyUser(targetUser.id);
      } else if (type === 'reject') {
        res = await adminService.rejectUser(targetUser.id, actionReason);
      } else if (type === 'suspend') {
        res = await adminService.suspendUser(targetUser.id, actionReason);
      } else if (type === 'reactivate') {
        res = await adminService.reactivateUser(targetUser.id, actionReason);
      }

      setSuccessNotice(
        res?.message || `User account status updated successfully.`
      );
      handleCloseActionModal();

      // If details modal is open for this user, refresh it
      if (detailUserId === targetUser.id) {
        handleOpenDetails(targetUser.id);
      }

      // Refresh directory list
      fetchUsers();
    } catch (err) {
      setActionError(
        err.response?.data?.message ||
          'Action failed. Please review the requirements and retry.'
      );
    } finally {
      setActionLoading(false);
    }
  };

  // Check if target user is current admin or admin role
  const isSelf = (targetUser) => currentAdmin && targetUser?.id === currentAdmin.id;
  const isAdminRole = (targetUser) => targetUser?.role === 'admin';

  return (
    <div className="space-y-6 max-w-7xl mx-auto pb-12">
      {/* Header Banner */}
      <div className="bg-white p-6 sm:p-8 rounded-3xl border border-slate-200/80 shadow-xs flex flex-col sm:flex-row items-start sm:items-center justify-between gap-6">
        <div>
          <div className="flex items-center gap-2.5">
            <span className="text-xs font-bold uppercase tracking-wider text-purple-700 bg-purple-50 px-3 py-1 rounded-full border border-purple-200">
              User Directory
            </span>
            <span className="text-xs text-slate-500 font-medium">
              Phase 8A Admin Management API
            </span>
          </div>

          <h1 className="text-2xl sm:text-3xl font-black text-slate-900 tracking-tight mt-2.5">
            User Management Directory
          </h1>
          <p className="text-sm text-slate-500 mt-1 max-w-2xl leading-relaxed">
            Review registration submissions, verify FSSAI licenses & NGO certifications, manage account statuses, or suspend non-compliant participants.
          </p>
        </div>

        <div className="flex items-center gap-3 w-full sm:w-auto">
          <Link
            to="/admin/dashboard"
            className="flex-1 sm:flex-initial inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors"
          >
            ← Back to Dashboard
          </Link>

          <button
            onClick={fetchUsers}
            disabled={loading}
            className="inline-flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-700 hover:bg-slate-50 transition-colors disabled:opacity-50"
            title="Refresh user directory"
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

      {/* Success Notification Alert */}
      {successNotice && (
        <div className="p-4 rounded-2xl bg-emerald-50 border border-emerald-200 text-emerald-800 text-sm flex items-start justify-between gap-3 shadow-xs animate-fadeIn">
          <div className="flex items-center gap-2.5">
            <svg className="w-5 h-5 text-emerald-600 shrink-0" fill="currentColor" viewBox="0 0 20 20">
              <path
                fillRule="evenodd"
                d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z"
                clipRule="evenodd"
              />
            </svg>
            <span className="font-semibold">{successNotice}</span>
          </div>
          <button
            onClick={() => setSuccessNotice(null)}
            className="text-emerald-700 hover:text-emerald-900 font-bold text-xs"
          >
            Dismiss
          </button>
        </div>
      )}

      {/* Filter and Search Bar */}
      <div className="bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-4">
        <form onSubmit={handleSearchSubmit} className="flex flex-col md:flex-row items-stretch md:items-center gap-3">
          {/* Keyword Search Input */}
          <div className="relative flex-1">
            <span className="absolute inset-y-0 left-0 pl-3.5 flex items-center pointer-events-none text-slate-400">
              🔍
            </span>
            <input
              type="text"
              value={searchInput}
              onChange={(e) => setSearchInput(e.target.value)}
              placeholder="Search by full name or email address..."
              className="w-full pl-10 pr-10 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm text-slate-800 placeholder-slate-400 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
            />
            {searchInput && (
              <button
                type="button"
                onClick={() => {
                  setSearchInput('');
                  setActiveSearch('');
                  setPage(1);
                  updateUrlParams(roleFilter, statusFilter, '', 1);
                }}
                className="absolute inset-y-0 right-0 pr-3 flex items-center text-slate-400 hover:text-slate-600 text-xs font-bold"
              >
                ✕
              </button>
            )}
          </div>

          {/* Role Dropdown */}
          <div className="w-full md:w-48">
            <select
              value={roleFilter}
              onChange={handleRoleChange}
              className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
            >
              {ADMIN_USER_ROLES.map((r) => (
                <option key={r.value} value={r.value}>
                  {r.label}
                </option>
              ))}
            </select>
          </div>

          {/* Status Dropdown */}
          <div className="w-full md:w-48">
            <select
              value={statusFilter}
              onChange={handleStatusChange}
              className="w-full py-2.5 px-3 bg-slate-50 border border-slate-200 rounded-xl text-sm font-semibold text-slate-700 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
            >
              {ADMIN_USER_STATUSES.map((s) => (
                <option key={s.value} value={s.value}>
                  {s.label}
                </option>
              ))}
            </select>
          </div>

          {/* Search Button */}
          <button
            type="submit"
            className="px-5 py-2.5 rounded-xl bg-slate-900 text-white text-xs sm:text-sm font-bold hover:bg-slate-800 transition-colors shadow-xs"
          >
            Search
          </button>

          {/* Clear Filters Button */}
          {hasActiveFilters && (
            <button
              type="button"
              onClick={handleClearFilters}
              className="px-4 py-2.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-100 transition-colors"
            >
              Clear
            </button>
          )}
        </form>

        {/* Quick Pending Filter Pill */}
        <div className="flex flex-wrap items-center justify-between gap-3 pt-2 border-t border-slate-100 text-xs">
          <div className="flex items-center gap-2">
            <span className="text-slate-400 font-medium">Quick Preset:</span>
            <button
              type="button"
              onClick={() => {
                setStatusFilter('pending');
                setRoleFilter('');
                setPage(1);
                updateUrlParams('', 'pending', activeSearch, 1);
              }}
              className={`px-3 py-1 rounded-full font-bold transition-all ${
                statusFilter === 'pending'
                  ? 'bg-amber-500 text-white shadow-xs'
                  : 'bg-amber-50 text-amber-800 border border-amber-200 hover:bg-amber-100'
              }`}
            >
              ⏳ Pending Approvals Only
            </button>
          </div>

          <div className="text-slate-500 font-medium">
            Showing <strong className="text-slate-800">{users.length}</strong> of{' '}
            <strong className="text-slate-800">{totalItems}</strong> users
          </div>
        </div>
      </div>

      {/* Directory Table / Feed */}
      {loading ? (
        <div className="py-24 flex flex-col items-center justify-center space-y-3 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <LoadingSpinner size="lg" color="emerald" />
          <p className="text-sm font-medium text-slate-500">Loading user accounts...</p>
        </div>
      ) : error ? (
        <div className="p-6 bg-white rounded-3xl border border-slate-200/80 shadow-xs">
          <ErrorMessage message={error} retry={fetchUsers} />
        </div>
      ) : users.length === 0 ? (
        <div className="bg-white rounded-3xl border border-slate-200/80 p-12 text-center shadow-xs">
          <EmptyState
            title="No users match your criteria"
            description={
              hasActiveFilters
                ? 'Try adjusting your role or status filters, or clear search keywords to view other accounts.'
                : 'No registered user accounts are currently present in the system.'
            }
            icon={
              <div className="w-16 h-16 mx-auto rounded-2xl bg-purple-50 text-purple-700 flex items-center justify-center text-3xl">
                👥
              </div>
            }
            action={
              hasActiveFilters ? (
                <button
                  onClick={handleClearFilters}
                  className="mt-4 px-4 py-2 rounded-xl bg-purple-700 text-white text-xs sm:text-sm font-bold hover:bg-purple-800 transition-colors"
                >
                  Clear All Filters
                </button>
              ) : null
            }
          />
        </div>
      ) : (
        <div className="space-y-4">
          {/* Desktop Table */}
          <div className="hidden lg:block bg-white rounded-3xl border border-slate-200/80 shadow-xs overflow-hidden">
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="bg-slate-50/75 border-b border-slate-200 text-[11px] font-black uppercase tracking-wider text-slate-500">
                    <th className="py-4 px-6">User / Account</th>
                    <th className="py-4 px-6">Role</th>
                    <th className="py-4 px-6">Organization & Location</th>
                    <th className="py-4 px-6">Status</th>
                    <th className="py-4 px-6">Registered</th>
                    <th className="py-4 px-6 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100 text-sm">
                  {users.map((u) => {
                    const roleBadge = getRoleBadge(u.role);
                    const statusBadge = getStatusBadge(u.status);
                    const isCurrentUser = isSelf(u);
                    const isProtectedAdmin = isAdminRole(u);

                    return (
                      <tr
                        key={u.id}
                        className={`hover:bg-slate-50/60 transition-colors ${
                          u.status === 'pending' ? 'bg-amber-50/20' : ''
                        }`}
                      >
                        {/* User / Account */}
                        <td className="py-4 px-6">
                          <div className="flex items-center gap-3">
                            <div className="w-9 h-9 rounded-xl bg-slate-100 text-slate-700 font-black text-xs flex items-center justify-center uppercase shrink-0 border border-slate-200">
                              {u.full_name ? u.full_name.charAt(0) : u.email.charAt(0)}
                            </div>
                            <div className="min-w-0">
                              <p className="font-bold text-slate-900 truncate">
                                {u.full_name || '—'}
                              </p>
                              <p className="text-xs text-slate-500 truncate">{u.email}</p>
                              {u.phone && (
                                <p className="text-[11px] text-slate-400 font-mono mt-0.5">
                                  {u.phone}
                                </p>
                              )}
                            </div>
                          </div>
                        </td>

                        {/* Role */}
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-bold border ${roleBadge.className}`}
                          >
                            <span>{roleBadge.icon}</span>
                            <span>{roleBadge.label}</span>
                          </span>
                        </td>

                        {/* Organization & Location */}
                        <td className="py-4 px-6">
                          {u.organization_name ? (
                            <div>
                              <p className="font-semibold text-slate-800 leading-tight">
                                {u.organization_name}
                              </p>
                              <p className="text-xs text-slate-500 mt-0.5">
                                {u.org_type && <span className="capitalize">{u.org_type} • </span>}
                                {u.city || 'Location unset'}
                              </p>
                            </div>
                          ) : (
                            <span className="text-xs text-slate-400 italic">No organization profile</span>
                          )}
                        </td>

                        {/* Status */}
                        <td className="py-4 px-6">
                          <span
                            className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border shadow-2xs ${statusBadge.className}`}
                          >
                            <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
                            {statusBadge.label}
                          </span>
                        </td>

                        {/* Registered */}
                        <td className="py-4 px-6 text-xs text-slate-500">
                          {formatDisplayDate(u.created_at)}
                        </td>

                        {/* Actions */}
                        <td className="py-4 px-6 text-right">
                          <div className="flex items-center justify-end gap-1.5">
                            {/* View Details Button */}
                            <button
                              onClick={() => handleOpenDetails(u.id)}
                              className="px-3 py-1.5 rounded-xl border border-slate-200 bg-white hover:bg-slate-50 text-xs font-bold text-slate-700 transition-colors shadow-2xs"
                              title="Inspect full account profile"
                            >
                              Details
                            </button>

                            {/* Lifecycle Actions */}
                            {isCurrentUser ? (
                              <span className="text-[11px] font-bold text-slate-400 px-2 py-1 bg-slate-100 rounded-lg">
                                Your Account
                              </span>
                            ) : isProtectedAdmin ? (
                              <span className="text-[11px] font-bold text-purple-700 px-2 py-1 bg-purple-50 rounded-lg">
                                Admin Protected
                              </span>
                            ) : (
                              <>
                                {/* Pending: Verify & Reject */}
                                {u.status === 'pending' && (
                                  <>
                                    <button
                                      onClick={() => handleInitiateAction('verify', u)}
                                      className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-2xs"
                                      title="Approve and verify account"
                                    >
                                      Verify
                                    </button>
                                    <button
                                      onClick={() => handleInitiateAction('reject', u)}
                                      className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-colors shadow-2xs"
                                      title="Reject account registration"
                                    >
                                      Reject
                                    </button>
                                  </>
                                )}

                                {/* Verified: Suspend */}
                                {u.status === 'verified' && (
                                  <button
                                    onClick={() => handleInitiateAction('suspend', u)}
                                    className="px-3 py-1.5 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-colors shadow-2xs"
                                    title="Suspend account access"
                                  >
                                    Suspend
                                  </button>
                                )}

                                {/* Suspended: Reactivate */}
                                {u.status === 'suspended' && (
                                  <button
                                    onClick={() => handleInitiateAction('reactivate', u)}
                                    className="px-3 py-1.5 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-2xs"
                                    title="Reactivate account to verified"
                                  >
                                    Reactivate
                                  </button>
                                )}

                                {/* Rejected: Re-verify or info */}
                                {u.status === 'rejected' && (
                                  <span className="text-[11px] font-semibold text-slate-400 px-2">
                                    Rejected
                                  </span>
                                )}
                              </>
                            )}
                          </div>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>

          {/* Mobile Card Feed */}
          <div className="lg:hidden space-y-3">
            {users.map((u) => {
              const roleBadge = getRoleBadge(u.role);
              const statusBadge = getStatusBadge(u.status);
              const isCurrentUser = isSelf(u);
              const isProtectedAdmin = isAdminRole(u);

              return (
                <div
                  key={u.id}
                  className={`bg-white p-5 rounded-3xl border border-slate-200/80 shadow-xs space-y-3 ${
                    u.status === 'pending' ? 'ring-2 ring-amber-400/30' : ''
                  }`}
                >
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3">
                      <div className="w-10 h-10 rounded-2xl bg-slate-100 text-slate-700 font-black text-sm flex items-center justify-center uppercase shrink-0 border border-slate-200">
                        {u.full_name ? u.full_name.charAt(0) : u.email.charAt(0)}
                      </div>
                      <div>
                        <h3 className="font-bold text-slate-900 leading-tight">
                          {u.full_name || '—'}
                        </h3>
                        <p className="text-xs text-slate-500">{u.email}</p>
                      </div>
                    </div>

                    <span
                      className={`inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full text-xs font-bold border ${statusBadge.className}`}
                    >
                      <span className={`w-1.5 h-1.5 rounded-full ${statusBadge.dotClass}`} />
                      {statusBadge.label}
                    </span>
                  </div>

                  <div className="grid grid-cols-2 gap-2 text-xs pt-2 border-t border-slate-100">
                    <div>
                      <span className="text-slate-400 font-medium block">Role:</span>
                      <span className={`inline-flex items-center gap-1 font-bold mt-0.5 text-xs ${roleBadge.className} px-2 py-0.5 rounded border`}>
                        {roleBadge.icon} {roleBadge.label}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-medium block">Organization:</span>
                      <span className="font-semibold text-slate-800 mt-0.5 block truncate">
                        {u.organization_name || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-medium block">City:</span>
                      <span className="font-semibold text-slate-700 mt-0.5 block">
                        {u.city || '—'}
                      </span>
                    </div>

                    <div>
                      <span className="text-slate-400 font-medium block">Registered:</span>
                      <span className="font-semibold text-slate-700 mt-0.5 block">
                        {formatDisplayDate(u.created_at)}
                      </span>
                    </div>
                  </div>

                  {/* Actions Bar */}
                  <div className="pt-3 border-t border-slate-100 flex flex-wrap items-center justify-end gap-2">
                    <button
                      onClick={() => handleOpenDetails(u.id)}
                      className="px-3.5 py-2 rounded-xl border border-slate-200 text-xs font-bold text-slate-700 hover:bg-slate-50 transition-colors"
                    >
                      View Details
                    </button>

                    {isCurrentUser ? (
                      <span className="text-xs font-bold text-slate-400 px-3 py-1.5 bg-slate-100 rounded-xl">
                        Your Account
                      </span>
                    ) : isProtectedAdmin ? (
                      <span className="text-xs font-bold text-purple-700 px-3 py-1.5 bg-purple-50 rounded-xl">
                        Admin Protected
                      </span>
                    ) : (
                      <>
                        {u.status === 'pending' && (
                          <>
                            <button
                              onClick={() => handleInitiateAction('verify', u)}
                              className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-2xs"
                            >
                              Verify
                            </button>
                            <button
                              onClick={() => handleInitiateAction('reject', u)}
                              className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-colors"
                            >
                              Reject
                            </button>
                          </>
                        )}

                        {u.status === 'verified' && (
                          <button
                            onClick={() => handleInitiateAction('suspend', u)}
                            className="px-3.5 py-2 rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 text-xs font-bold transition-colors"
                          >
                            Suspend
                          </button>
                        )}

                        {u.status === 'suspended' && (
                          <button
                            onClick={() => handleInitiateAction('reactivate', u)}
                            className="px-3.5 py-2 rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white text-xs font-bold transition-colors shadow-2xs"
                          >
                            Reactivate
                          </button>
                        )}
                      </>
                    )}
                  </div>
                </div>
              );
            })}
          </div>

          {/* Pagination Controls */}
          {totalPages > 1 && (
            <div className="bg-white p-4 rounded-2xl border border-slate-200/80 shadow-xs flex items-center justify-between gap-4 mt-4">
              <span className="text-xs sm:text-sm text-slate-500 font-medium">
                Page <span className="font-bold text-slate-800">{page}</span> of{' '}
                <span className="font-bold text-slate-800">{totalPages}</span> ({totalItems} total)
              </span>

              <div className="flex items-center gap-2">
                <button
                  onClick={() => {
                    const prev = Math.max(page - 1, 1);
                    setPage(prev);
                    updateUrlParams(roleFilter, statusFilter, activeSearch, prev);
                  }}
                  disabled={page <= 1}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Previous
                </button>
                <button
                  onClick={() => {
                    const next = Math.min(page + 1, totalPages);
                    setPage(next);
                    updateUrlParams(roleFilter, statusFilter, activeSearch, next);
                  }}
                  disabled={page >= totalPages}
                  className="px-3.5 py-1.5 rounded-xl border border-slate-200 text-xs sm:text-sm font-semibold text-slate-600 hover:bg-slate-50 disabled:opacity-40 disabled:cursor-not-allowed transition-colors"
                >
                  Next
                </button>
              </div>
            </div>
          )}
        </div>
      )}

      {/* ======================================================== */}
      {/* USER DETAILS MODAL (GET /api/admin/users/<id>)           */}
      {/* ======================================================== */}
      {detailUserId && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-2xl rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn my-8">
            {/* Modal Header */}
            <div className="px-6 py-5 bg-slate-50 border-b border-slate-100 flex items-center justify-between">
              <div>
                <h3 className="text-lg font-black text-slate-900">User & Profile Dossier</h3>
                <p className="text-xs text-slate-500">User ID: #{detailUserId} • Verified Administrative Inspection</p>
              </div>
              <button
                onClick={handleCloseDetails}
                className="w-8 h-8 rounded-full bg-white border border-slate-200 text-slate-500 hover:text-slate-800 flex items-center justify-center text-sm font-bold shadow-2xs"
              >
                ✕
              </button>
            </div>

            {/* Modal Body */}
            <div className="p-6 space-y-6 max-h-[75vh] overflow-y-auto">
              {detailLoading ? (
                <div className="py-16 flex flex-col items-center justify-center space-y-3">
                  <LoadingSpinner size="md" color="emerald" />
                  <p className="text-xs text-slate-500">Loading user profile details...</p>
                </div>
              ) : detailError ? (
                <div className="p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-800 text-sm">
                  {detailError}
                </div>
              ) : detailUser ? (
                <div className="space-y-6">
                  {/* Account Summary Strip */}
                  <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 flex flex-wrap items-center justify-between gap-4">
                    <div>
                      <p className="text-xs font-bold uppercase text-slate-400">Account Identity</p>
                      <h4 className="text-base font-black text-slate-900 mt-0.5">
                        {detailUser.full_name || 'No name provided'}
                      </h4>
                      <p className="text-xs text-slate-600 font-mono mt-0.5">{detailUser.email}</p>
                    </div>

                    <div className="flex flex-wrap items-center gap-2">
                      <span
                        className={`inline-flex items-center gap-1.5 px-3 py-1 rounded-full text-xs font-bold border ${
                          getStatusBadge(detailUser.status).className
                        }`}
                      >
                        <span
                          className={`w-1.5 h-1.5 rounded-full ${
                            getStatusBadge(detailUser.status).dotClass
                          }`}
                        />
                        {getStatusBadge(detailUser.status).label}
                      </span>

                      <span
                        className={`inline-flex items-center gap-1 px-3 py-1 rounded-full text-xs font-bold border ${
                          getRoleBadge(detailUser.role).className
                        }`}
                      >
                        {getRoleBadge(detailUser.role).icon} {getRoleBadge(detailUser.role).label}
                      </span>
                    </div>
                  </div>

                  {/* Account Meta Grid */}
                  <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 text-xs">
                    <div className="p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="text-slate-400 font-medium block">Phone Number</span>
                      <span className="font-bold text-slate-800 mt-1 block font-mono">
                        {detailUser.phone || '—'}
                      </span>
                    </div>
                    <div className="p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="text-slate-400 font-medium block">Registration Date</span>
                      <span className="font-bold text-slate-800 mt-1 block">
                        {formatDisplayDate(detailUser.created_at)}
                      </span>
                    </div>
                    <div className="p-3 bg-white border border-slate-200 rounded-xl">
                      <span className="text-slate-400 font-medium block">Last Updated</span>
                      <span className="font-bold text-slate-800 mt-1 block">
                        {formatDisplayDate(detailUser.updated_at)}
                      </span>
                    </div>
                  </div>

                  {/* Donor Profile Section */}
                  {detailUser.role === 'donor' && detailUser.donor_profile && (
                    <div className="space-y-3 p-5 rounded-2xl bg-amber-50/40 border border-amber-200/80">
                      <div className="flex items-center gap-2 text-amber-900 font-black text-sm">
                        <span>🍲</span>
                        <span>Food Donor Business Profile</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-slate-500 font-medium block">Organization Name:</span>
                          <span className="font-bold text-slate-900 block mt-0.5">
                            {detailUser.donor_profile.organization_name}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">Establishment Type:</span>
                          <span className="font-bold text-slate-900 block mt-0.5 capitalize">
                            {detailUser.donor_profile.org_type}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">Contact Person:</span>
                          <span className="font-bold text-slate-900 block mt-0.5">
                            {detailUser.donor_profile.contact_person}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">Contact Phone:</span>
                          <span className="font-bold text-slate-900 block mt-0.5 font-mono">
                            {detailUser.donor_profile.phone}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">City & Pincode:</span>
                          <span className="font-bold text-slate-900 block mt-0.5">
                            {detailUser.donor_profile.city} – {detailUser.donor_profile.pincode}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">FSSAI License No:</span>
                          <span className="font-bold text-slate-900 block mt-0.5 font-mono">
                            {detailUser.donor_profile.fssai_license_no || 'Not provided'}
                          </span>
                        </div>
                        <div className="sm:col-span-2">
                          <span className="text-slate-500 font-medium block">Physical Address:</span>
                          <span className="font-semibold text-slate-800 block mt-0.5 whitespace-pre-line">
                            {detailUser.donor_profile.address}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* NGO Profile Section */}
                  {detailUser.role === 'ngo' && detailUser.ngo_profile && (
                    <div className="space-y-3 p-5 rounded-2xl bg-blue-50/40 border border-blue-200/80">
                      <div className="flex items-center gap-2 text-blue-900 font-black text-sm">
                        <span>🏢</span>
                        <span>NGO Verification Profile</span>
                      </div>

                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
                        <div>
                          <span className="text-slate-500 font-medium block">NGO Name:</span>
                          <span className="font-bold text-slate-900 block mt-0.5">
                            {detailUser.ngo_profile.ngo_name}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">Registration / Darpan ID:</span>
                          <span className="font-bold text-slate-900 block mt-0.5 font-mono">
                            {detailUser.ngo_profile.registration_number}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">Contact Person:</span>
                          <span className="font-bold text-slate-900 block mt-0.5">
                            {detailUser.ngo_profile.contact_person}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">Contact Phone:</span>
                          <span className="font-bold text-slate-900 block mt-0.5 font-mono">
                            {detailUser.ngo_profile.phone}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">City & Pincode:</span>
                          <span className="font-bold text-slate-900 block mt-0.5">
                            {detailUser.ngo_profile.city} – {detailUser.ngo_profile.pincode}
                          </span>
                        </div>
                        <div>
                          <span className="text-slate-500 font-medium block">Beneficiary Capacity:</span>
                          <span className="font-bold text-slate-900 block mt-0.5">
                            {detailUser.ngo_profile.beneficiary_capacity || 0} meals / day
                          </span>
                        </div>
                        <div className="sm:col-span-2">
                          <span className="text-slate-500 font-medium block">Operational Address:</span>
                          <span className="font-semibold text-slate-800 block mt-0.5 whitespace-pre-line">
                            {detailUser.ngo_profile.operational_address}
                          </span>
                        </div>
                      </div>
                    </div>
                  )}

                  {/* Security Notice */}
                  <div className="p-3 rounded-xl bg-slate-50 border border-slate-200 text-[11px] text-slate-500 flex items-center gap-2">
                    <span>🔒</span>
                    <span>
                      Authentication credentials, tokens, and password hashes are strictly protected and never serialized.
                    </span>
                  </div>
                </div>
              ) : null}
            </div>

            {/* Modal Footer with Actions */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex flex-wrap items-center justify-between gap-3">
              <button
                type="button"
                onClick={handleCloseDetails}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 transition-colors"
              >
                Close
              </button>

              {detailUser && !isSelf(detailUser) && !isAdminRole(detailUser) && (
                <div className="flex flex-wrap items-center gap-2">
                  {detailUser.status === 'pending' && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleInitiateAction('verify', detailUser)}
                        className="px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-2xs"
                      >
                        Verify Account
                      </button>
                      <button
                        type="button"
                        onClick={() => handleInitiateAction('reject', detailUser)}
                        className="px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 transition-colors"
                      >
                        Reject Registration
                      </button>
                    </>
                  )}

                  {detailUser.status === 'verified' && (
                    <button
                      type="button"
                      onClick={() => handleInitiateAction('suspend', detailUser)}
                      className="px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-rose-50 hover:bg-rose-100 text-rose-800 border border-rose-200 transition-colors"
                    >
                      Suspend Account
                    </button>
                  )}

                  {detailUser.status === 'suspended' && (
                    <button
                      type="button"
                      onClick={() => handleInitiateAction('reactivate', detailUser)}
                      className="px-4 py-2 text-xs sm:text-sm font-bold rounded-xl bg-emerald-600 hover:bg-emerald-700 text-white transition-colors shadow-2xs"
                    >
                      Reactivate Account
                    </button>
                  )}
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* ======================================================== */}
      {/* ACTION CONFIRMATION MODAL                                */}
      {/* ======================================================== */}
      {actionTarget && (
        <div className="fixed inset-0 z-50 overflow-y-auto bg-slate-900/60 backdrop-blur-xs flex items-center justify-center p-4">
          <div className="bg-white w-full max-w-lg rounded-3xl shadow-2xl border border-slate-100 overflow-hidden transform transition-all animate-fadeIn">
            <div className="p-6 space-y-4">
              <div className="flex items-center gap-3">
                <div
                  className={`w-12 h-12 rounded-2xl flex items-center justify-center text-2xl shrink-0 ${
                    actionTarget.type === 'verify' || actionTarget.type === 'reactivate'
                      ? 'bg-emerald-100 text-emerald-800'
                      : 'bg-rose-100 text-rose-800'
                  }`}
                >
                  {actionTarget.type === 'verify' && '✓'}
                  {actionTarget.type === 'reactivate' && '↺'}
                  {actionTarget.type === 'reject' && '✕'}
                  {actionTarget.type === 'suspend' && '⛔'}
                </div>

                <div>
                  <h3 className="text-lg font-black text-slate-900">
                    {actionTarget.type === 'verify' && 'Verify Account'}
                    {actionTarget.type === 'reject' && 'Reject Account Registration'}
                    {actionTarget.type === 'suspend' && 'Suspend User Account'}
                    {actionTarget.type === 'reactivate' && 'Reactivate Suspended Account'}
                  </h3>
                  <p className="text-xs text-slate-500">
                    Target User: <strong className="text-slate-800">{actionTarget.user.email}</strong>
                  </p>
                </div>
              </div>

              {/* Informational description */}
              <div className="p-4 rounded-2xl bg-slate-50 border border-slate-200 text-xs text-slate-600 leading-relaxed">
                {actionTarget.type === 'verify' && (
                  <p>
                    Approving this account certifies that all credentials and licenses have been reviewed. The user will receive full platform access to donate or claim surplus food.
                  </p>
                )}
                {actionTarget.type === 'reject' && (
                  <p>
                    Rejecting this registration will mark the account as rejected and prevent access to donation operations. You may optionally supply a rejection reason for the applicant.
                  </p>
                )}
                {actionTarget.type === 'suspend' && (
                  <p>
                    Suspending this account immediately revokes access to create food listings, submit requests, and coordinate pickups. Provide an optional reason for the audit log.
                  </p>
                )}
                {actionTarget.type === 'reactivate' && (
                  <p>
                    Reactivating this account transitions its status back to verified, restoring full platform features.
                  </p>
                )}
              </div>

              {/* Reason / Notes Textarea for actions that support it */}
              {actionTarget.type !== 'verify' && (
                <div className="space-y-1.5">
                  <label className="text-xs font-bold text-slate-700 block">
                    {actionTarget.type === 'reject' && 'Rejection Reason (Optional)'}
                    {actionTarget.type === 'suspend' && 'Suspension Reason (Optional)'}
                    {actionTarget.type === 'reactivate' && 'Reactivation Notes (Optional)'}
                  </label>
                  <textarea
                    rows={3}
                    maxLength={500}
                    value={actionReason}
                    onChange={(e) => setActionReason(e.target.value)}
                    placeholder="Enter reason or compliance notes (max 500 characters)..."
                    className="w-full p-3 bg-slate-50 border border-slate-200 rounded-xl text-xs text-slate-800 focus:outline-none focus:ring-2 focus:ring-purple-500 focus:bg-white transition-all"
                  />
                  <div className="text-right text-[11px] text-slate-400">
                    {actionReason.length} / 500
                  </div>
                </div>
              )}

              {/* Action Error Display */}
              {actionError && (
                <div className="p-3 rounded-xl bg-rose-50 border border-rose-200 text-rose-800 text-xs font-semibold">
                  {actionError}
                </div>
              )}
            </div>

            {/* Modal Actions */}
            <div className="px-6 py-4 bg-slate-50 border-t border-slate-100 flex items-center justify-end gap-3">
              <button
                type="button"
                onClick={handleCloseActionModal}
                disabled={actionLoading}
                className="px-4 py-2 text-xs sm:text-sm font-semibold rounded-xl bg-white border border-slate-200 text-slate-700 hover:bg-slate-100 disabled:opacity-40 transition-colors"
              >
                Cancel
              </button>

              <button
                type="button"
                onClick={handleConfirmAction}
                disabled={actionLoading}
                className={`inline-flex items-center gap-2 px-5 py-2 text-xs sm:text-sm font-bold rounded-xl text-white transition-colors shadow-xs disabled:opacity-50 ${
                  actionTarget.type === 'verify' || actionTarget.type === 'reactivate'
                    ? 'bg-emerald-600 hover:bg-emerald-700'
                    : 'bg-rose-600 hover:bg-rose-700'
                }`}
              >
                {actionLoading ? (
                  <>
                    <LoadingSpinner size="sm" color="white" />
                    <span>Processing...</span>
                  </>
                ) : (
                  <>
                    {actionTarget.type === 'verify' && 'Confirm Verification'}
                    {actionTarget.type === 'reject' && 'Confirm Rejection'}
                    {actionTarget.type === 'suspend' && 'Confirm Suspension'}
                    {actionTarget.type === 'reactivate' && 'Confirm Reactivation'}
                  </>
                )}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};

export default AdminUsersPage;
