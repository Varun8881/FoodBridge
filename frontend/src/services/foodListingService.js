import api from './api';

export const FOOD_CATEGORIES = [
  { value: 'cooked_meals', label: 'Cooked Meals' },
  { value: 'raw_ingredients', label: 'Raw Ingredients' },
  { value: 'packaged_food', label: 'Packaged Food' },
  { value: 'baked_goods', label: 'Baked Goods' },
  { value: 'fruits_vegetables', label: 'Fruits & Vegetables' },
  { value: 'beverages', label: 'Beverages' },
  { value: 'other', label: 'Other' },
];

export const FOOD_UNITS = [
  { value: 'kg', label: 'Kilograms (kg)' },
  { value: 'meals', label: 'Meals (portions)' },
  { value: 'packets', label: 'Packets' },
  { value: 'liters', label: 'Liters' },
  { value: 'trays', label: 'Trays' },
  { value: 'boxes', label: 'Boxes' },
];

export const FOOD_STATUSES = [
  { value: '', label: 'All Statuses' },
  { value: 'available', label: 'Available' },
  { value: 'partially_claimed', label: 'Partially Claimed' },
  { value: 'fully_claimed', label: 'Fully Claimed' },
  { value: 'expired', label: 'Expired' },
  { value: 'cancelled', label: 'Cancelled' },
];

/**
 * Service managing Donor Food Listings operations
 */
export const foodListingService = {
  /**
   * GET /api/food-listings/my-listings
   * Fetch authenticated donor's listings with pagination and status filtering
   */
  async getMyListings(params = {}) {
    const response = await api.get('/food-listings/my-listings', { params });
    return response.data;
  },

  /**
   * GET /api/food-listings/<listing_id>
   * Retrieve single listing details for the authenticated donor
   */
  async getListing(listingId) {
    const response = await api.get(`/food-listings/${listingId}`);
    return response.data;
  },

  /**
   * POST /api/food-listings
   * Publish a new surplus food listing
   */
  async createListing(listingData) {
    const response = await api.post('/food-listings', listingData);
    return response.data;
  },

  /**
   * PUT /api/food-listings/<listing_id>
   * Update an existing food listing (allowed only if not cancelled or expired)
   */
  async updateListing(listingId, listingData) {
    const response = await api.put(`/food-listings/${listingId}`, listingData);
    return response.data;
  },

  /**
   * PATCH /api/food-listings/<listing_id>/cancel
   * Cancel an eligible food listing (cannot cancel if fully_claimed, already cancelled, or expired)
   */
  async cancelListing(listingId) {
    const response = await api.patch(`/food-listings/${listingId}/cancel`);
    return response.data;
  },
};

export default foodListingService;
