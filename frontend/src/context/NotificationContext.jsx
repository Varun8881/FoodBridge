import React, { createContext, useState, useEffect, useCallback, useContext } from 'react';
import useAuth from '../hooks/useAuth';
import notificationService from '../services/notificationService';

export const NotificationContext = createContext(null);

export const NotificationProvider = ({ children }) => {
  const { isAuthenticated } = useAuth();
  const [unreadCount, setUnreadCount] = useState(0);
  const [loadingCount, setLoadingCount] = useState(false);

  // Fetch unread count when authenticated session is active
  const fetchUnreadCount = useCallback(async () => {
    if (!isAuthenticated) {
      setUnreadCount(0);
      return;
    }

    try {
      setLoadingCount(true);
      const res = await notificationService.getUnreadCount();
      if (typeof res?.unread_count === 'number') {
        setUnreadCount(res.unread_count);
      }
    } catch (err) {
      // Gracefully ignore notification count failure to not disrupt navigation
      console.warn('Failed to fetch unread notification count:', err?.message);
    } finally {
      setLoadingCount(false);
    }
  }, [isAuthenticated]);

  // Initial fetch upon authentication
  useEffect(() => {
    if (isAuthenticated) {
      fetchUnreadCount();
    } else {
      setUnreadCount(0);
    }
  }, [isAuthenticated, fetchUnreadCount]);

  // Fast optimistic decrement
  const decrementUnreadCount = useCallback((amount = 1) => {
    setUnreadCount((prev) => Math.max(0, prev - amount));
  }, []);

  const value = {
    unreadCount,
    loadingCount,
    fetchUnreadCount,
    setUnreadCount,
    decrementUnreadCount,
  };

  return (
    <NotificationContext.Provider value={value}>
      {children}
    </NotificationContext.Provider>
  );
};

export const useNotifications = () => {
  const context = useContext(NotificationContext);
  if (!context) {
    // Return safe fallback if used outside NotificationProvider
    return {
      unreadCount: 0,
      loadingCount: false,
      fetchUnreadCount: () => Promise.resolve(),
      setUnreadCount: () => {},
      decrementUnreadCount: () => {},
    };
  }
  return context;
};

export default NotificationContext;
