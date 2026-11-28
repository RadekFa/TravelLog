// Volání API seznamu přání (státy, které chce uživatel navštívit).
import { API_URL } from '../config/api';
import type { UnlockedAchievement } from '../context/TripContext';

export interface WishlistItem {
  countryCode: string;
  createdAt: string;
  // den příjezdu cesty, která sen splnila (null = zatím nesplněno)
  fulfilledOn: string | null;
}

export interface WishlistResult {
  items: WishlistItem[];
  newlyUnlocked: UnlockedAchievement[];
}

const request = async <T>(token: string | null, path: string, method = 'GET'): Promise<T> => {
  const response = await fetch(`${API_URL}/api/wishlist${path}`, { method, headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

export const wishlistApi = {
  list: (token: string | null) => request<WishlistItem[]>(token, ''),
  add: (token: string | null, code: string) => request<WishlistResult>(token, `/${code}`, 'PUT'),
  remove: (token: string | null, code: string) => request<WishlistItem[]>(token, `/${code}`, 'DELETE'),
};
