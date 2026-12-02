// Rok v cestování: shrnutí roku spočítané serverem a jeho sdílení do Aktivity.
import { API_URL } from '../config/api';
import type { Person } from './socialApi';

export interface RecapTripRef {
  id: number;
  countryCode: string;
  arrivalDate: string;
  departureDate: string;
  days: number;
  likes: number;
}

export interface Recap {
  user: Person;
  year: number;
  mine: boolean;
  trips: number;
  countries: string[];
  newCountries: string[];
  continents: string[];
  daysAbroad: number;
  daysInYear: number;
  topMonth: number | null;
  topMonthDays: number;
  longestTrip: RecapTripRef | null;
  mostLikedTrip: RecapTripRef | null;
  firstTrip: RecapTripRef | null;
  photos: number;
  videos: number;
  entries: number;
  topMood: string | null;
  likes: number;
  comments: number;
  transport: Record<string, number>;
  photoUrls: string[];
  availableYears: number[];
  sharedAt: string | null;
  shareNote: string | null;
}

// zkrácené shrnutí v příspěvku Aktivity
export interface RecapSummary {
  year: number;
  countries: number;
  newCountries: number;
  continents: number;
  daysAbroad: number;
  countryCodes: string[];
}

export const RECAP_NOTE_MAX = 280;

export class RecapError extends Error {
  status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.status = status;
  }
}

const call = async <T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${API_URL}/api/recap/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!response.ok) throw new RecapError(response.status);
  return response.json();
};

export const recapApi = {
  mine: (token: string | null, year: number) => call<Recap>(token, `${year}`),
  ofUser: (token: string | null, userId: number, year: number) => call<Recap>(token, `users/${userId}/${year}`),
  share: (token: string | null, year: number, note: string) =>
    call<Recap>(token, `${year}/share`, { method: 'PUT', body: JSON.stringify({ note }) }),
  unshare: (token: string | null, year: number) => call<Recap>(token, `${year}/share`, { method: 'DELETE' }),
};
