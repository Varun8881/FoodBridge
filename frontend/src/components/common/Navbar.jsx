import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useNotifications from '../../hooks/useNotifications';
import { ROLES, ACCOUNT_STATUS } from '../../utils/constants';

export const Navbar = () => {
  const { user, isAuthenticated, logout } = useAuth();
  const { unreadCount } = useNotifications();
  const navigate = useNavigate();
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  const getDashboardPath = () => {
    if (!user) return '/';
    if (user.role === ROLES.DONOR) return '/donor/dashboard';
    if (user.role === ROLES.NGO) return '/ngo/dashboard';
    if (user.role === ROLES.ADMIN) return '/admin/dashboard';
    return '/';
  };

  const getNotificationsPath = () => {
    if (!user) return '/login';
    if (user.role === ROLES.DONOR) return '/donor/notifications';
    if (user.role === ROLES.NGO) return '/ngo/notifications';
    return '/admin/dashboard';
  };

  const getPickupsPath = () => {
    if (!user) return null;
    if (user.role === ROLES.DONOR) return '/donor/pickups';
    if (user.role === ROLES.NGO) return '/ngo/pickups';
    return null;
  };

  const showNotifications = user && (user.role === ROLES.DONOR || user.role === ROLES.NGO);

  const getRoleBadgeColor = () => {
    if (user?.role === ROLES.ADMIN) return 'bg-purple-100 text-purple-800 border-purple-200';
    if (user?.role === ROLES.NGO) return 'bg-blue-100 text-blue-800 border-blue-200';
    return 'bg-emerald-100 text-emerald-800 border-emerald-200';
  };

  const getStatusBadge = () => {
    if (!user) return null;
    if (user.status === ACCOUNT_STATUS.VERIFIED) {
      return <span className="text-xs px-2 py-0.5 rounded-full bg-emerald-100 text-emerald-700 font-medium border border-emerald-200">Verified</span>;
    }
    if (user.status === ACCOUNT_STATUS.PENDING) {
      return <span className="text-xs px-2 py-0.5 rounded-full bg-amber-100 text-amber-800 font-medium border border-amber-200">Pending</span>;
    }
    if (user.status === ACCOUNT_STATUS.SUSPENDED) {
      return <span className="text-xs px-2 py-0.5 rounded-full bg-rose-100 text-rose-800 font-medium border border-rose-200">Suspended</span>;
    }
    return <span className="text-xs px-2 py-0.5 rounded-full bg-slate-100 text-slate-700 font-medium border border-slate-200">{user.status}</span>;
  };

  return (
    <header className="bg-white border-b border-slate-200 sticky top-0 z-40 shadow-xs">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8">
        <div className="flex items-center justify-between h-16">
          {/* Logo */}
          <Link to={isAuthenticated ? getDashboardPath() : '/'} className="flex items-center gap-2.5">
            <span className="w-10 h-10 rounded-xl bg-emerald-700 text-white flex items-center justify-center text-xl shadow-xs">
              🍲
            </span>
            <div>
              <span className="text-xl font-black text-emerald-900 tracking-tight block leading-none">
                FoodBridge
              </span>
              <span className="text-[10px] font-semibold uppercase tracking-wider text-amber-600 block leading-tight mt-0.5">
                Surplus Food Rescue
              </span>
            </div>
          </Link>

          {/* Desktop Navigation */}
          <nav className="hidden md:flex items-center gap-4">
            {isAuthenticated ? (
              <>
                <Link
                  to={getDashboardPath()}
                  className="text-sm font-semibold text-slate-700 hover:text-emerald-700 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Dashboard
                </Link>

                {getPickupsPath() && (
                  <Link
                    to={getPickupsPath()}
                    className="text-sm font-semibold text-slate-700 hover:text-emerald-700 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors flex items-center gap-1.5"
                  >
                    <span>🚚</span> Pickups
                  </Link>
                )}

                {/* Notifications Bell Button for Donor and NGO roles */}
                {showNotifications && (
                  <Link
                    to={getNotificationsPath()}
                    className="relative p-2 rounded-xl text-slate-600 hover:text-emerald-700 hover:bg-slate-50 transition-colors border border-slate-200 flex items-center justify-center"
                    title="Notifications"
                    aria-label="View notifications"
                  >
                    <span className="text-base leading-none">🔔</span>
                    {unreadCount > 0 && (
                      <span className="absolute -top-1.5 -right-1.5 min-w-[18px] h-[18px] px-1 rounded-full bg-amber-500 text-slate-950 font-black text-[10px] flex items-center justify-center ring-2 ring-white shadow-xs">
                        {unreadCount > 99 ? '99+' : unreadCount}
                      </span>
                    )}
                  </Link>
                )}

                <div className="h-6 w-px bg-slate-200" />

                {/* User Info Capsule */}
                <div className="flex items-center gap-2 px-3 py-1.5 bg-slate-50 border border-slate-200 rounded-xl">
                  <div className="text-right">
                    <p className="text-xs font-bold text-slate-800 leading-tight">
                      {user?.full_name || user?.email}
                    </p>
                    <div className="flex items-center gap-1.5 mt-0.5 justify-end">
                      <span className={`text-[10px] uppercase font-bold px-1.5 py-0.2 rounded border ${getRoleBadgeColor()}`}>
                        {user?.role}
                      </span>
                      {getStatusBadge()}
                    </div>
                  </div>
                </div>

                <button
                  onClick={handleLogout}
                  className="text-xs font-semibold px-3 py-2 text-slate-600 hover:text-rose-700 hover:bg-rose-50 rounded-lg transition-colors border border-slate-200"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/"
                  className="text-sm font-semibold text-slate-600 hover:text-emerald-800 px-3 py-2 rounded-lg hover:bg-slate-50 transition-colors"
                >
                  Home
                </Link>
                <Link
                  to="/register/donor"
                  className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 px-3 py-2 rounded-lg hover:bg-emerald-50 transition-colors"
                >
                  Donate Food
                </Link>
                <Link
                  to="/register/ngo"
                  className="text-sm font-semibold text-emerald-700 hover:text-emerald-800 px-3 py-2 rounded-lg hover:bg-emerald-50 transition-colors"
                >
                  Claim Food (NGO)
                </Link>
                <Link
                  to="/login"
                  className="text-sm font-semibold px-4 py-2 bg-emerald-700 hover:bg-emerald-800 text-white rounded-xl shadow-xs transition-colors"
                >
                  Sign In
                </Link>
              </>
            )}
          </nav>

          {/* Mobile menu button with unread indicator */}
          <div className="md:hidden flex items-center gap-2">
            {showNotifications && unreadCount > 0 && (
              <Link
                to={getNotificationsPath()}
                className="relative p-1.5 rounded-lg text-slate-700 hover:bg-slate-100"
                aria-label="Notifications"
              >
                <span>🔔</span>
                <span className="absolute -top-1 -right-1 min-w-[16px] h-[16px] px-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-[9px] flex items-center justify-center ring-2 ring-white">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              </Link>
            )}

            <button
              onClick={() => setMobileMenuOpen(!mobileMenuOpen)}
              className="p-2 rounded-lg text-slate-600 hover:text-slate-900 hover:bg-slate-100"
              aria-label="Toggle menu"
            >
              {mobileMenuOpen ? '✕' : '☰'}
            </button>
          </div>
        </div>

        {/* Mobile dropdown */}
        {mobileMenuOpen && (
          <div className="md:hidden border-t border-slate-200 py-3 space-y-2">
            {isAuthenticated ? (
              <>
                <div className="px-3 py-2 bg-slate-50 rounded-lg mb-2">
                  <p className="text-sm font-bold text-slate-800">{user?.full_name || user?.email}</p>
                  <p className="text-xs text-slate-500 uppercase font-semibold">{user?.role} • {user?.status}</p>
                </div>
                <Link
                  to={getDashboardPath()}
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-lg"
                >
                  Dashboard
                </Link>
                {getPickupsPath() && (
                  <Link
                    to={getPickupsPath()}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center gap-2 px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    <span>🚚</span> Pickups
                  </Link>
                )}
                {showNotifications && (
                  <Link
                    to={getNotificationsPath()}
                    onClick={() => setMobileMenuOpen(false)}
                    className="flex items-center justify-between px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-lg"
                  >
                    <span className="flex items-center gap-2">
                      <span>🔔</span> Notifications
                    </span>
                    {unreadCount > 0 && (
                      <span className="px-2 py-0.5 rounded-full bg-amber-500 text-slate-950 font-black text-xs">
                        {unreadCount}
                      </span>
                    )}
                  </Link>
                )}
                <button
                  onClick={() => {
                    setMobileMenuOpen(false);
                    handleLogout();
                  }}
                  className="w-full text-left px-3 py-2 text-sm font-semibold text-rose-700 hover:bg-rose-50 rounded-lg"
                >
                  Sign Out
                </button>
              </>
            ) : (
              <>
                <Link
                  to="/"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-semibold text-slate-700 hover:bg-slate-50 rounded-lg"
                >
                  Home
                </Link>
                <Link
                  to="/register/donor"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 rounded-lg"
                >
                  Donate Food
                </Link>
                <Link
                  to="/register/ngo"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-semibold text-emerald-700 hover:bg-emerald-50 rounded-lg"
                >
                  Claim Food (NGO)
                </Link>
                <Link
                  to="/login"
                  onClick={() => setMobileMenuOpen(false)}
                  className="block px-3 py-2 text-sm font-semibold bg-emerald-700 text-white rounded-lg text-center"
                >
                  Sign In
                </Link>
              </>
            )}
          </div>
        )}
      </div>
    </header>
  );
};

export default Navbar;
