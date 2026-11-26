// Volání API administrace (přehled provozu, moderace, záznam akcí) a správy vlastního účtu.
import { API_URL } from '../config/api';

export interface PageResponse<T> {
  items: T[];
  page: number;
  totalPages: number;
  totalElements: number;
}

export interface AdminOverview {
  users: number;
  newUsersLast30Days: number;
  activeUsersLast30Days: number;
  trips: number;
  photos: number;
  photoStorageBytes: number;
  routes: number;
  completedRoutes: number;
  friendships: number;
  topCountries: { isoCode: string; trips: number; travelers: number }[];
}

interface Owner { id: number; username: string }

export interface ModerationPhoto {
  id: number;
  url: string;
  caption: string | null;
  createdAt: string;
  tripId: number;
  countryCode: string;
  owner: Owner;
}

export interface ModerationNote {
  tripId: number;
  note: string;
  countryCode: string;
  createdAt: string;
  owner: Owner;
}

export interface AdminActionEntry {
  id: number;
  adminUsername: string;
  action: 'DELETE_USER' | 'CHANGE_ROLE' | 'DELETE_PHOTO' | 'CLEAR_NOTE';
  targetType: string;
  targetId: number | null;
  details: string | null;
  createdAt: string;
}

export interface Account {
  id: number;
  email: string;
  username: string;
  fullName: string | null;
  birthDate: string | null;
  registrationYear: number;
  role: string;
}

// chyba API se zprávou ze serveru (např. "Username is already taken!") a stavovým kódem
export class ApiError extends Error {
  status: number;
  fields?: Record<string, string>;

  constructor(message: string, status: number, fields?: Record<string, string>) {
    super(message);
    this.status = status;
    this.fields = fields;
  }
}

const request = async <T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${API_URL}/api/${path}`, {
    ...init,
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers }
  });
  if (!response.ok) {
    let body: { message?: unknown } = {};
    try {
      body = await response.json();
    } catch {
      // odpověď bez těla
    }
    const fields = typeof body.message === 'object' && body.message !== null ? body.message as Record<string, string> : undefined;
    throw new ApiError(typeof body.message === 'string' ? body.message : `HTTP ${response.status}`, response.status, fields);
  }
  return response.status === 204 ? (undefined as T) : response.json();
};

export const adminApi = {
  overview: (token: string | null) => request<AdminOverview>(token, 'admin/overview'),
  photos: (token: string | null, page: number) => request<PageResponse<ModerationPhoto>>(token, `admin/photos?page=${page}`),
  deletePhoto: (token: string | null, id: number) => request<void>(token, `admin/photos/${id}`, { method: 'DELETE' }),
  notes: (token: string | null, page: number) => request<PageResponse<ModerationNote>>(token, `admin/notes?page=${page}`),
  clearNote: (token: string | null, tripId: number) => request<void>(token, `admin/notes/${tripId}`, { method: 'DELETE' }),
  actions: (token: string | null, page: number) => request<PageResponse<AdminActionEntry>>(token, `admin/actions?page=${page}`),
};

export const accountApi = {
  get: (token: string | null) => request<Account>(token, 'account'),
  updateProfile: (token: string | null, profile: { fullName: string; username: string; birthDate: string | null }) =>
    request<Account>(token, 'account/profile', { method: 'PUT', body: JSON.stringify(profile) }),
  changePassword: (token: string | null, currentPassword: string, newPassword: string) =>
    request<void>(token, 'account/password', { method: 'PUT', body: JSON.stringify({ currentPassword, newPassword }) }),
  deleteAccount: (token: string | null, password: string) =>
    request<void>(token, 'account/delete', { method: 'POST', body: JSON.stringify({ password }) }),
};
