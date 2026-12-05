import api from '../services/api';

/**
 * Authentication service communicating with backend /api/auth endpoints.
 */
export const authService = {
  /**
   * Authenticate user with email and password
   * POST /api/auth/login
   */
  async login(credentials) {
    const response = await api.post('/auth/login', credentials);
    return response.data;
  },

  /**
   * Fetch live authenticated user profile
   * GET /api/auth/me
   */
  async getCurrentUser() {
    const response = await api.get('/auth/me');
    return response.data;
  },

  /**
   * Register a new Donor
   * POST /api/auth/register/donor
   */
  async registerDonor(donorData) {
    const response = await api.post('/auth/register/donor', donorData);
    return response.data;
  },

  /**
   * Register a new NGO
   * POST /api/auth/register/ngo
   */
  async registerNgo(ngoData) {
    const response = await api.post('/auth/register/ngo', ngoData);
    return response.data;
  },
};
