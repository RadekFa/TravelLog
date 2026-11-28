// Volání API plánovaných tras.
import { API_URL } from '../config/api';
import type { UnlockedAchievement } from '../context/TripContext';

export interface RouteStop {
  id: number;
  position: number;
  country: { isoCode: string; continent: string };
  arrivalDate: string | null;
  departureDate: string | null;
}

export interface PlannedRoute {
  id: number;
  name: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  note: string | null;
  createdAt: string;
  completedAt: string | null;
  stops: RouteStop[];
  // cesty vzniklé převodem trasy (naplánované i proběhlé)
  trips: RouteTrip[];
}

export interface RouteTrip {
  id: number;
  countryCode: string;
  arrivalDate: string;
  departureDate: string;
}

// data trasy z editoru (data ve formátu YYYY-MM-DD, zastávky v pořadí trasy)
export interface RouteInput {
  name: string;
  plannedStart: string | null;
  plannedEnd: string | null;
  note: string;
  stops: { countryCode: string; arrivalDate: string | null; departureDate: string | null }[];
}

export interface RouteCompletion {
  route: PlannedRoute;
  createdTrips: number;
  plannedTrips: number;
  newlyUnlocked: UnlockedAchievement[];
}

const request = async <T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${API_URL}/api/routes${path}`, {
    ...init,
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers }
  });
  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.message === 'string') message = body.message;
    } catch {
      // odpověď bez těla
    }
    throw new Error(message);
  }
  return response.status === 204 ? (undefined as T) : response.json();
};

export const routesApi = {
  list: (token: string | null) => request<PlannedRoute[]>(token, ''),
  get: (token: string | null, id: number) => request<PlannedRoute>(token, `/${id}`),
  create: (token: string | null, input: RouteInput) =>
    request<PlannedRoute>(token, '', { method: 'POST', body: JSON.stringify(input) }),
  update: (token: string | null, id: number, input: RouteInput) =>
    request<PlannedRoute>(token, `/${id}`, { method: 'PUT', body: JSON.stringify(input) }),
  remove: (token: string | null, id: number) => request<void>(token, `/${id}`, { method: 'DELETE' }),
  complete: (token: string | null, id: number) =>
    request<RouteCompletion>(token, `/${id}/complete`, { method: 'POST' }),
};
