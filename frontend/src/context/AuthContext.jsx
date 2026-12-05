import React, { createContext, useState, useEffect, useCallback } from 'react';
import { authService } from '../services/authService';
import { STORAGE_KEYS, ACCOUNT_STATUS } from '../utils/constants';

export const AuthContext = createContext(null);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [profile, setProfile] = useState(null);
  const [token, setToken] = useState(() => sessionStorage.getItem(STORAGE_KEYS.TOKEN));
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  // Restore authenticated session on initial mount for the current browser tab
  useEffect(() => {
    let isMounted = true;

    // Purge any legacy shared localStorage auth tokens so tabs never cross-contaminate
    try {
      localStorage.removeItem(STORAGE_KEYS.TOKEN);
      localStorage.removeItem(STORAGE_KEYS.USER);
    } catch (_) {}

    const restoreSession = async () => {
      const storedToken = sessionStorage.getItem(STORAGE_KEYS.TOKEN);
      if (!storedToken) {
        if (isMounted) setLoading(false);
        return;
      }

      try {
        const response = await authService.getCurrentUser();
        if (isMounted && response?.user) {
          setUser(response.user);
          setProfile(response.profile || null);
          setToken(storedToken);
        }
      } catch (err) {
        // If token is expired or user record deleted, clear stored credentials in this tab
        if (isMounted) {
          sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
          sessionStorage.removeItem(STORAGE_KEYS.USER);
          setUser(null);
          setProfile(null);
          setToken(null);
        }
      } finally {
        if (isMounted) setLoading(false);
      }
    };

    restoreSession();

    return () => {
      isMounted = false;
    };
  }, []);

  /**
   * Log in user with credentials and persist session in the current tab's sessionStorage.
   * Supports both login({ email, password }) and login(email, password).
   */
  const login = useCallback(async (emailOrCredentials, maybePassword) => {
    setError(null);
    let credentials;
    if (typeof emailOrCredentials === 'object' && emailOrCredentials !== null) {
      credentials = emailOrCredentials;
    } else {
      credentials = { email: emailOrCredentials, password: maybePassword };
    }

    try {
      const response = await authService.login(credentials);
      if (response?.access_token && response?.user) {
        sessionStorage.setItem(STORAGE_KEYS.TOKEN, response.access_token);
        sessionStorage.setItem(STORAGE_KEYS.USER, JSON.stringify(response.user));
        setToken(response.access_token);
        setUser(response.user);
        setProfile(response.profile || null);
        return {
          success: true,
          data: response,
          user: response.user,
          profile: response.profile,
        };
      }
      throw new Error('Invalid authentication response from server.');
    } catch (err) {
      const errMsg =
        err.response?.data?.message ||
        err.message ||
        'Login failed. Please check your credentials.';
      setError(errMsg);
      return { success: false, error: errMsg };
    }
  }, []);

  /**
   * Refresh the live user profile from the database
   */
  const refreshUser = useCallback(async () => {
    try {
      const response = await authService.getCurrentUser();
      if (response?.user) {
        setUser(response.user);
        setProfile(response.profile || null);
        return response.user;
      }
    } catch (err) {
      console.warn('Failed to refresh user profile:', err);
    }
    return null;
  }, []);

  /**
   * Log out user, purge current tab's sessionStorage, and clear active state
   */
  const logout = useCallback(() => {
    sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
    sessionStorage.removeItem(STORAGE_KEYS.USER);
    setUser(null);
    setProfile(null);
    setToken(null);
    setError(null);
  }, []);

  const value = {
    user,
    profile,
    token,
    loading,
    error,
    isAuthenticated: Boolean(user && token),
    isVerified: user?.status === ACCOUNT_STATUS.VERIFIED,
    role: user?.role || null,
    status: user?.status || null,
    login,
    logout,
    refreshUser,
    fetchCurrentUser: refreshUser,
  };

  return <AuthContext.Provider value={value}>{children}</AuthContext.Provider>;
};

export default AuthContext;
