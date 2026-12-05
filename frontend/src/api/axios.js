// Backwards-compatible export bridging legacy imports to the centralized api service
import api from '../services/api';
export * from '../services/api';
export default api;
