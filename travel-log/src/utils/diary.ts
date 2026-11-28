// Výpočty nad deníkem cesty: dny cesty, pokrok vyplnění, zastávky na mapě a převládající nálada.
import type { Trip, TripEntry } from '../context/TripContext';
import { MOODS, type Mood } from '../data/moods';
import { fromIsoDate, toIsoDate } from './date';

// cesta se počítá do úspěchů za kompletní deník, jen pokud trvala alespoň tolik dní
// (stejná hodnota jako AchievementService.MIN_DIARY_TRIP_DAYS na backendu)
export const DIARY_MIN_DAYS = 3;
// pojistka proti nekonečné smyčce u poškozených dat
const MAX_DAYS = 400;

// všechny dny cesty ve formátu YYYY-MM-DD včetně dne příjezdu i odjezdu
export const tripDayList = (from: string, to: string): string[] => {
  const start = fromIsoDate(from);
  const end = fromIsoDate(to);
  if (!start || !end) return [];
  const days: string[] = [];
  for (const day = new Date(start); day <= end && days.length < MAX_DAYS; day.setDate(day.getDate() + 1)) {
    days.push(toIsoDate(day));
  }
  return days;
};

// pořadí dne v cestě (1 = den příjezdu)
export const dayNumber = (trip: Pick<Trip, 'arrivalDate' | 'departureDate'>, date: string): number =>
  tripDayList(trip.arrivalDate, trip.departureDate).indexOf(date) + 1;

export interface DiaryProgress {
  days: number;        // délka cesty ve dnech
  described: number;   // dny, které mají alespoň jeden zápisek
  percent: number;
  complete: boolean;   // každý den cesty má zápisek
  // kompletní deník se započítá do úspěchů (cesta je dost dlouhá)
  countsForAchievement: boolean;
}

export const diaryProgress = (trip: Pick<Trip, 'arrivalDate' | 'departureDate' | 'entries'>): DiaryProgress => {
  const days = tripDayList(trip.arrivalDate, trip.departureDate);
  const dated = new Set(trip.entries.map((e) => e.entryDate));
  const described = days.filter((d) => dated.has(d)).length;
  const complete = days.length > 0 && described === days.length;
  return {
    days: days.length,
    described,
    percent: days.length ? Math.round((described / days.length) * 100) : 0,
    complete,
    countsForAchievement: complete && days.length >= DIARY_MIN_DAYS,
  };
};

// zápisky seskupené podle dne (v pořadí, jak přišly ze serveru – chronologicky)
export const entriesByDay = (entries: TripEntry[]): Map<string, TripEntry[]> => {
  const result = new Map<string, TripEntry[]>();
  for (const entry of entries) {
    const list = result.get(entry.entryDate) ?? [];
    list.push(entry);
    result.set(entry.entryDate, list);
  }
  return result;
};

const placeKey = (name: string) => name.trim().toLocaleLowerCase();

// zastávka na mapě cesty: místo se souřadnicemi a pořadí jeho první návštěvy
export interface DiaryStop {
  name: string;
  lat: number;
  lon: number;
  order: number;
  entryIds: number[];
}

// místa ze zápisků v pořadí cesty; po sobě jdoucí zápisky ze stejného místa tvoří jednu zastávku
export const diaryStops = (entries: TripEntry[]): DiaryStop[] => {
  const stops: DiaryStop[] = [];
  for (const entry of entries) {
    if (!entry.placeName || entry.latitude == null || entry.longitude == null) continue;
    const last = stops[stops.length - 1];
    if (last && placeKey(last.name) === placeKey(entry.placeName)) {
      last.entryIds.push(entry.id);
      continue;
    }
    stops.push({ name: entry.placeName, lat: entry.latitude, lon: entry.longitude, order: stops.length + 1, entryIds: [entry.id] });
  }
  return stops;
};

// počet různých měst v deníku (bez ohledu na velikost písmen, stejně jako backend)
export const distinctPlaces = (entries: TripEntry[]): number =>
  new Set(entries.filter((e) => e.placeName).map((e) => placeKey(e.placeName!))).size;

// nejčastější nálada; při shodě vyhrává ta lepší
export const dominantMood = (entries: TripEntry[]): Mood | null => {
  const counts = new Map<Mood, number>();
  entries.forEach((e) => { if (e.mood) counts.set(e.mood, (counts.get(e.mood) ?? 0) + 1); });
  let best: Mood | null = null;
  for (const mood of MOODS) {
    if ((counts.get(mood) ?? 0) > (best ? counts.get(best)! : 0)) best = mood;
  }
  return best;
};
