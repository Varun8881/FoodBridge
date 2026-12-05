import axios from 'axios';
import { STORAGE_KEYS } from '../utils/constants';

/**
 * Centralized Axios instance for FoodBridge API communication.
 * Base URL defaults to VITE_API_BASE_URL or fallback to /api (handled via Vite proxy in dev).
 */
const api = axios.create({
  baseURL: import.meta.env.VITE_API_BASE_URL || '/api',
  timeout: 15000,
  headers: {
    'Content-Type': 'application/json',
    'Accept': 'application/json',
  },
});

// Request interceptor: Attach JWT Bearer token when available from current tab's sessionStorage
api.interceptors.request.use(
  (config) => {
    const token = sessionStorage.getItem(STORAGE_KEYS.TOKEN);
    if (token) {
      config.headers.Authorization = `Bearer ${token}`;
    }
    return config;
  },
  (error) => Promise.reject(error)
);

// Response interceptor: Standardize errors and handle 401 unauthorized
api.interceptors.response.use(
  (response) => response,
  (error) => {
    // Check if error is 401 Unauthorized
    if (error.response && error.response.status === 401) {
      const currentPath = window.location.pathname;
      const isPublicPath = ['/', '/login', '/register/donor', '/register/ngo', '/unauthorized'].includes(currentPath);

      // Only clear tab-specific token and redirect if not already on public/auth pages to prevent redirect loops
      if (!isPublicPath) {
        sessionStorage.removeItem(STORAGE_KEYS.TOKEN);
        sessionStorage.removeItem(STORAGE_KEYS.USER);
        window.location.href = '/login?expired=true';
      }
    }

    const errorMsg =
      error.response?.data?.message ||
      error.message ||
      'An unexpected network error occurred';

    // Log in non-production for debugging
    if (import.meta.env.DEV) {
      console.warn(`[API ${error.config?.method?.toUpperCase()} ${error.config?.url}]:`, errorMsg);
    }

    return Promise.reject(error);
  }
);

/**
 * Health check endpoint helper
 */
export const checkHealth = async () => {
  const response = await api.get('/health');
  return response.data;
};

export default api;
