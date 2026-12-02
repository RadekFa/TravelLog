// Spolucestující: přátelé, které autor označil u cesty, a cesty, na kterých jsem označený já.
import { API_URL } from '../config/api';
import type { Trip, TripCompanion } from '../context/TripContext';
import type { Person } from './socialApi';

export const MAX_COMPANIONS = 10;

export interface TaggedTrip {
  owner: Person;
  trip: Trip;
}

const call = async <T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${API_URL}/api/visits/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.status === 204 ? (undefined as T) : response.json();
};

export const companionsApi = {
  set: (token: string | null, tripId: number, userIds: number[]) =>
    call<TripCompanion[]>(token, `${tripId}/companions`, { method: 'PUT', body: JSON.stringify({ userIds }) }),
  leave: (token: string | null, tripId: number) => call<void>(token, `${tripId}/companions/me`, { method: 'DELETE' }),
  tagged: (token: string | null) => call<TaggedTrip[]>(token, 'tagged'),
};
