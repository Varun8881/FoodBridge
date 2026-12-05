import React, { Suspense, lazy } from 'react';
import { Routes, Route, Navigate } from 'react-router-dom';

// Layouts
import PublicLayout from '../components/layout/PublicLayout';
import DonorLayout from '../components/layout/DonorLayout';
import NgoLayout from '../components/layout/NgoLayout';
import AdminLayout from '../components/layout/AdminLayout';

// Common Components
import PageLoader from '../components/common/PageLoader';

// Route Guards
import ProtectedRoute from './ProtectedRoute';
import RoleBasedRoute from './RoleBasedRoute';

// Public & Common Pages (Lazy Loaded)
const LandingPage = lazy(() => import('../pages/common/LandingPage'));
const NotFoundPage = lazy(() => import('../pages/common/NotFoundPage'));
const UnauthorizedPage = lazy(() => import('../pages/common/UnauthorizedPage'));
const AccountStatusPage = lazy(() => import('../pages/common/AccountStatusPage'));

// Auth Pages (Lazy Loaded)
const LoginPage = lazy(() => import('../pages/auth/LoginPage'));
const DonorRegisterPage = lazy(() => import('../pages/auth/DonorRegisterPage'));
const NgoRegisterPage = lazy(() => import('../pages/auth/NgoRegisterPage'));

// Donor Pages (Lazy Loaded)
const DonorDashboardPage = lazy(() => import('../pages/donor/DonorDashboardPage'));
const DonorListingsPage = lazy(() => import('../pages/donor/DonorListingsPage'));
const DonorRequestsPage = lazy(() => import('../pages/donor/DonorRequestsPage'));
const DonorPickupsPage = lazy(() => import('../pages/donor/DonorPickupsPage'));
const DonorNotificationsPage = lazy(() => import('../pages/donor/DonorNotificationsPage'));
const DonorProfilePage = lazy(() => import('../pages/donor/DonorProfilePage'));

// NGO Pages (Lazy Loaded)
const NgoDashboardPage = lazy(() => import('../pages/ngo/NgoDashboardPage'));
const NgoBrowseFoodPage = lazy(() => import('../pages/ngo/NgoBrowseFoodPage'));
const NgoRequestsPage = lazy(() => import('../pages/ngo/NgoRequestsPage'));
const NgoPickupsPage = lazy(() => import('../pages/ngo/NgoPickupsPage'));
const NgoNotificationsPage = lazy(() => import('../pages/ngo/NgoNotificationsPage'));
const NgoProfilePage = lazy(() => import('../pages/ngo/NgoProfilePage'));

// Admin Pages (Lazy Loaded)
const AdminDashboardPage = lazy(() => import('../pages/admin/AdminDashboardPage'));
const AdminUsersPage = lazy(() => import('../pages/admin/AdminUsersPage'));
const AdminFoodListingsPage = lazy(() => import('../pages/admin/AdminFoodListingsPage'));
const AdminReportsPage = lazy(() => import('../pages/admin/AdminReportsPage'));

// Constants
import { ROLES } from '../utils/constants';

export const AppRoutes = () => {
  return (
    <Suspense fallback={<PageLoader message="Loading FoodBridge..." />}>
      <Routes>
        {/* 1. Public & Auth Routes (Inside PublicLayout) */}
        <Route element={<PublicLayout />}>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route path="/register/donor" element={<DonorRegisterPage />} />
          <Route path="/register/ngo" element={<NgoRegisterPage />} />
          <Route path="/unauthorized" element={<UnauthorizedPage />} />
          <Route path="/account-status" element={<AccountStatusPage />} />
        </Route>

        {/* 2. Donor Routes (Protected, Verified, Donor-Only, Inside DonorLayout) */}
        <Route
          path="/donor"
          element={
            <ProtectedRoute requireVerified={true}>
              <RoleBasedRoute allowedRoles={[ROLES.DONOR]}>
                <DonorLayout />
              </RoleBasedRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/donor/dashboard" replace />} />
          <Route path="dashboard" element={<DonorDashboardPage />} />
          <Route path="listings" element={<DonorListingsPage />} />
          <Route path="requests" element={<DonorRequestsPage />} />
          <Route path="pickups" element={<DonorPickupsPage />} />
          <Route path="notifications" element={<DonorNotificationsPage />} />
          <Route path="profile" element={<DonorProfilePage />} />
        </Route>

        {/* 3. NGO Routes (Protected, Verified, NGO-Only, Inside NgoLayout) */}
        <Route
          path="/ngo"
          element={
            <ProtectedRoute requireVerified={true}>
              <RoleBasedRoute allowedRoles={[ROLES.NGO]}>
                <NgoLayout />
              </RoleBasedRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/ngo/dashboard" replace />} />
          <Route path="dashboard" element={<NgoDashboardPage />} />
          <Route path="browse-food" element={<NgoBrowseFoodPage />} />
          <Route path="requests" element={<NgoRequestsPage />} />
          <Route path="pickups" element={<NgoPickupsPage />} />
          <Route path="notifications" element={<NgoNotificationsPage />} />
          <Route path="profile" element={<NgoProfilePage />} />
        </Route>

        {/* 4. Admin Routes (Protected, Admin-Only, Inside AdminLayout) */}
        <Route
          path="/admin"
          element={
            <ProtectedRoute requireVerified={false}>
              <RoleBasedRoute allowedRoles={[ROLES.ADMIN]}>
                <AdminLayout />
              </RoleBasedRoute>
            </ProtectedRoute>
          }
        >
          <Route index element={<Navigate to="/admin/dashboard" replace />} />
          <Route path="dashboard" element={<AdminDashboardPage />} />
          <Route path="users" element={<AdminUsersPage />} />
          <Route path="food-listings" element={<AdminFoodListingsPage />} />
          <Route path="reports" element={<AdminReportsPage />} />
        </Route>

        {/* 5. Catch-All Route (404 Not Found) */}
        <Route element={<PublicLayout />}>
          <Route path="*" element={<NotFoundPage />} />
        </Route>
      </Routes>
    </Suspense>
  );
};

export default AppRoutes;
