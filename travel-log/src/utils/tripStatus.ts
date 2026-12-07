// Stav cesty podle dnešního data: naplánovaná (příjezd v budoucnu), právě probíhající, nebo proběhlá.
// Naplánované cesty se nepočítají do navštívených států, statistik ani úspěchů (stejně jako na backendu).
import type { Trip } from '../context/TripContext';
import { fromIsoDate, toIsoDate } from './date';

export type TripStatus = 'planned' | 'ongoing' | 'past';
type Dated = Pick<Trip, 'arrivalDate' | 'departureDate'>;

export const todayIso = (): string => toIsoDate(new Date());

export const tripStatus = (trip: Dated, today = todayIso()): TripStatus =>
  trip.arrivalDate > today ? 'planned' : trip.departureDate >= today ? 'ongoing' : 'past';

// cesty, které už začaly (počítají se jako navštívené)
export const startedTrips = <T extends Dated>(trips: T[], today = todayIso()): T[] =>
  trips.filter((trip) => trip.arrivalDate <= today);

// „Cestuje od“: rok první proběhlé cesty, nebo rok registrace, pokud je dřív (nebo cesty chybí)
export const travelingSince = (registrationYear: number | null | undefined, trips: Dated[]): number | null => {
  const years = startedTrips(trips).map((trip) => Number(trip.arrivalDate.slice(0, 4)));
  if (registrationYear) years.push(registrationYear);
  return years.length > 0 ? Math.min(...years) : null;
};

// naplánované cesty od nejbližší
export const plannedTrips = <T extends Dated>(trips: T[], today = todayIso()): T[] =>
  trips.filter((trip) => trip.arrivalDate > today).sort((a, b) => a.arrivalDate.localeCompare(b.arrivalDate));

// stav trasy podle cest, které z ní vznikly: koncept (nepřevedená), naplánovaná, probíhající, procestovaná
export type RouteStatus = 'draft' | 'scheduled' | 'ongoing' | 'travelled';

export const routeStatus = (trips: Dated[], today = todayIso()): RouteStatus => {
  if (trips.length === 0) return 'draft';
  const statuses = trips.map((trip) => tripStatus(trip, today));
  if (statuses.every((s) => s === 'planned')) return 'scheduled';
  if (statuses.every((s) => s === 'past')) return 'travelled';
  return 'ongoing';
};

const DAY_MS = 86_400_000;

// počet celých dní mezi dvěma daty YYYY-MM-DD (kladný, pokud je "to" později)
export const daysBetween = (from: string, to: string): number =>
  Math.round((fromIsoDate(to)!.getTime() - fromIsoDate(from)!.getTime()) / DAY_MS);

// zbývající čas do půlnoci dne příjezdu (místní čas)
export const countdownTo = (date: string, now = new Date()): { days: number; hours: number; minutes: number; total: number } => {
  const total = Math.max(0, fromIsoDate(date)!.getTime() - now.getTime());
  return {
    days: Math.floor(total / DAY_MS),
    hours: Math.floor((total % DAY_MS) / 3_600_000),
    minutes: Math.floor((total % 3_600_000) / 60_000),
    total,
  };
};
