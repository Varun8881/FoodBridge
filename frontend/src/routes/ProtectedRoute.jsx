import React from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import useAuth from '../hooks/useAuth';
import PageLoader from '../components/common/PageLoader';
import { ACCOUNT_STATUS, ROLES } from '../utils/constants';

/**
 * ProtectedRoute
 * Ensures the user is authenticated before accessing the route.
 * Optionally checks if the user account is verified (for donors and NGOs).
 */
export const ProtectedRoute = ({ children, requireVerified = false }) => {
  const { isAuthenticated, loading, user } = useAuth();
  const location = useLocation();

  if (loading) {
    return <PageLoader message="Verifying session..." />;
  }

  if (!isAuthenticated) {
    return <Navigate to="/login" state={{ from: location }} replace />;
  }

  // Admins do not require verified flag checks (admins are verified internally)
  if (requireVerified && user?.role !== ROLES.ADMIN) {
    if (user?.status !== ACCOUNT_STATUS.VERIFIED) {
      return <Navigate to="/account-status" replace />;
    }
  }

  return children ? children : <Outlet />;
};

export default ProtectedRoute;
