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
  follows: number;
  blockedUsers: number;
  activeLoginsLast7Days: number;
  failedLoginsLast7Days: number;
  topCountries: { isoCode: string; trips: number; travelers: number }[];
}

interface Owner { id: number; username: string }

export type UserStatusFilter = 'all' | 'blocked' | 'admins';

// uživatel v administraci (e-mail vidí jen administrátor)
export interface AdminUserRow {
  id: number;
  username: string;
  fullName: string | null;
  email: string;
  role: string;
  createdAt: string;
  blockedAt: string | null;
  lastLoginAt: string | null;
  countries: number;
  trips: number;
}

export type LoginOutcome = 'SUCCESS' | 'WRONG_PASSWORD' | 'BLOCKED';

export interface LoginEntry {
  id: number;
  user: Owner;
  outcome: LoginOutcome;
  ipAddress: string | null;
  userAgent: string | null;
  createdAt: string;
}

export interface DailyActivity {
  date: string;
  activeUsers: number;
  newTrips: number;
  registrations: number;
}

export interface ModerationPhoto {
  id: number;
  url: string;
  caption: string | null;
  createdAt: string;
  tripId: number;
  countryCode: string;
  owner: Owner;
  video?: boolean;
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
  // sdílený účet veřejné ukázky: heslo nejde změnit ani účet smazat
  demo: boolean;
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
  activity: (token: string | null, days = 30) => request<DailyActivity[]>(token, `admin/activity?days=${days}`),
  users: (token: string | null, query: string, status: UserStatusFilter, page: number) =>
    request<PageResponse<AdminUserRow>>(token, `admin/users?query=${encodeURIComponent(query)}&status=${status}&page=${page}&size=20`),
  block: (token: string | null, id: number) => request<void>(token, `admin/users/${id}/block`, { method: 'POST' }),
  unblock: (token: string | null, id: number) => request<void>(token, `admin/users/${id}/block`, { method: 'DELETE' }),
  changeRole: (token: string | null, id: number, role: string) =>
    request<unknown>(token, `users/${id}/role`, { method: 'PUT', body: JSON.stringify({ role }) }),
  deleteUser: (token: string | null, id: number) => request<unknown>(token, `users/${id}`, { method: 'DELETE' }),
  logins: (token: string | null, page: number, userId?: number | null, failedOnly = false) =>
    request<PageResponse<LoginEntry>>(token, `admin/logins?page=${page}&size=20${userId ? `&userId=${userId}` : ''}${failedOnly ? '&failed=true' : ''}`),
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
