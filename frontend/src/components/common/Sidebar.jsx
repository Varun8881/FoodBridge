import React from 'react';
import { NavLink } from 'react-router-dom';
import useAuth from '../../hooks/useAuth';
import useNotifications from '../../hooks/useNotifications';
import { ROLES } from '../../utils/constants';

export const Sidebar = () => {
  const { user } = useAuth();
  const { unreadCount } = useNotifications();
  if (!user) return null;

  const donorLinks = [
    { to: '/donor/dashboard', label: 'Dashboard', icon: '📊' },
    { to: '/donor/listings', label: 'My Food Listings', icon: '🍲' },
    { to: '/donor/requests', label: 'Donation Requests', icon: '📥' },
    { to: '/donor/pickups', label: 'Pickups', icon: '🚚' },
    { to: '/donor/notifications', label: 'Notifications', icon: '🔔' },
    { to: '/donor/profile', label: 'Donor Profile', icon: '🏢' },
  ];

  const ngoLinks = [
    { to: '/ngo/dashboard', label: 'Dashboard', icon: '📊' },
    { to: '/ngo/browse-food', label: 'Browse Surplus Food', icon: '🔍' },
    { to: '/ngo/requests', label: 'My Requests', icon: '📋' },
    { to: '/ngo/pickups', label: 'Pickups', icon: '🚚' },
    { to: '/ngo/notifications', label: 'Notifications', icon: '🔔' },
    { to: '/ngo/profile', label: 'NGO Profile', icon: '🏢' },
  ];

  const adminLinks = [
    { to: '/admin/dashboard', label: 'Overview Metrics', icon: '📈' },
    { to: '/admin/users', label: 'User Directory', icon: '👥' },
    { to: '/admin/food-listings', label: 'Listing Moderation', icon: '🛡️' },
    { to: '/admin/reports', label: 'Reports & Analytics', icon: '📑' },
  ];

  let links = [];
  let roleTitle = 'Navigation';
  if (user.role === ROLES.DONOR) {
    links = donorLinks;
    roleTitle = 'Donor Portal';
  } else if (user.role === ROLES.NGO) {
    links = ngoLinks;
    roleTitle = 'NGO Portal';
  } else if (user.role === ROLES.ADMIN) {
    links = adminLinks;
    roleTitle = 'Admin Console';
  }

  return (
    <aside className="w-64 bg-white border-r border-slate-200 min-h-[calc(100vh-4rem)] flex flex-col p-4">
      <div className="mb-4 px-3 py-2 bg-slate-50 rounded-xl border border-slate-100">
        <p className="text-[11px] font-bold uppercase tracking-wider text-slate-400">Section</p>
        <p className="text-sm font-black text-slate-800">{roleTitle}</p>
      </div>

      <nav className="space-y-1 flex-1">
        {links.map((link) => {
          const isNotificationLink = link.to.endsWith('/notifications');

          return (
            <NavLink
              key={link.to}
              to={link.to}
              className={({ isActive }) =>
                `flex items-center justify-between px-3 py-2.5 rounded-xl text-sm font-semibold transition-all ${
                  isActive
                    ? 'bg-emerald-50 text-emerald-800 border-r-4 border-emerald-600 shadow-xs'
                    : 'text-slate-600 hover:bg-slate-50 hover:text-slate-900'
                }`
              }
            >
              <div className="flex items-center gap-3">
                <span className="text-lg leading-none">{link.icon}</span>
                <span>{link.label}</span>
              </div>

              {isNotificationLink && unreadCount > 0 && (
                <span className="ml-2 px-2 py-0.5 rounded-full text-[11px] font-black bg-amber-500 text-slate-950 shadow-xs">
                  {unreadCount > 99 ? '99+' : unreadCount}
                </span>
              )}
            </NavLink>
          );
        })}
      </nav>

      <div className="mt-auto pt-4 border-t border-slate-100 text-[11px] text-slate-400 text-center">
        FoodBridge v1.0 • Verified Role Access
      </div>
    </aside>
  );
};

export default Sidebar;
