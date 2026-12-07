import type { Trip } from '../context/TripContext';
import { tripDays } from './format';
import { matchesSearch } from './search';

export type TripSort = 'newest' | 'oldest' | 'longest' | 'photos';

export interface TripFilter {
  query: string;
  // rok příjezdu ('all' = všechny)
  year: string;
  // kód kontinentu ('all' = všechny)
  continent: string;
  sort: TripSort;
}

export const EMPTY_TRIP_FILTER: TripFilter = { query: '', year: 'all', continent: 'all', sort: 'newest' };

export const isFiltered = (filter: TripFilter) =>
  filter.query.trim() !== '' || filter.year !== 'all' || filter.continent !== 'all';

// roky, ve kterých nějaká cesta začala, od nejnovějšího
export const tripYears = (trips: Trip[]) =>
  [...new Set(trips.map((trip) => trip.arrivalDate.slice(0, 4)))].sort((a, b) => b.localeCompare(a));

/*
vyfiltruje a seřadí cesty
- hledá v názvu státu a hlavního města (v jazyce aplikace), v poznámce, v názvu trasy
  a v místech a nadpisech zápisků z deníku
- texty státu dodává volající (překlady), aby funkce nezávisela na jazyce
*/
export const filterTrips = (trips: Trip[], filter: TripFilter, countryTexts: (isoCode: string) => string[]): Trip[] => {
  const matches = (trip: Trip) => {
    if (filter.year !== 'all' && !trip.arrivalDate.startsWith(filter.year)) return false;
    if (filter.continent !== 'all' && trip.country.continent !== filter.continent) return false;
    return matchesSearch(filter.query, [
      ...countryTexts(trip.country.isoCode),
      trip.note, trip.routeName,
      ...trip.entries.flatMap((entry) => [entry.placeName, entry.title]),
    ]);
  };

  const byDate = (a: Trip, b: Trip) => b.arrivalDate.localeCompare(a.arrivalDate);
  const compare: Record<TripSort, (a: Trip, b: Trip) => number> = {
    newest: byDate,
    oldest: (a, b) => -byDate(a, b),
    longest: (a, b) => tripDays(b.arrivalDate, b.departureDate) - tripDays(a.arrivalDate, a.departureDate) || byDate(a, b),
    photos: (a, b) => b.photos.length - a.photos.length || byDate(a, b),
  };
  return trips.filter(matches).sort(compare[filter.sort]);
};
