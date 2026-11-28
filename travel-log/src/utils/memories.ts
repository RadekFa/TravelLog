// Vzpomínky „Před rokem jsi byl…“: cesty, které ve stejném týdnu probíhaly v některém z minulých let.
import type { Trip, TripEntry, TripPhoto } from '../context/TripContext';
import { fromIsoDate, toIsoDate } from './date';

// kolik dní kolem dnešního data se ještě počítá jako „tento týden“
export const MEMORY_WINDOW_DAYS = 3;

export interface Memory {
  trip: Trip;
  yearsAgo: number;
  date: string;               // den cesty, který odpovídá dnešku (nebo nejbližší v okně)
  exact: boolean;             // přesně dnešní den před lety
  dayNumber: number;          // kolikátý den cesty to byl
  entry: TripEntry | null;    // zápisek deníku z toho dne (nebo nejbližší)
  photo: TripPhoto | null;    // fotka zápisku, jinak první fotka cesty
}

const shiftYears = (date: Date, years: number) => {
  const shifted = new Date(date);
  shifted.setFullYear(date.getFullYear() - years);
  return shifted;
};

// najde vzpomínku: nejdřív přesně dnešní den, jinak nejbližší den v okně ±MEMORY_WINDOW_DAYS; novější roky mají přednost
export const findMemory = (trips: Trip[], today = new Date()): Memory | null => {
  const candidates: Memory[] = [];
  const oldestYear = Math.min(...trips.map((t) => Number(t.arrivalDate.slice(0, 4))), today.getFullYear());

  for (let yearsAgo = 1; today.getFullYear() - yearsAgo >= oldestYear; yearsAgo++) {
    const anchor = shiftYears(today, yearsAgo);
    for (let offset = 0; offset <= MEMORY_WINDOW_DAYS; offset++) {
      for (const sign of offset === 0 ? [0] : [-1, 1]) {
        const day = new Date(anchor);
        day.setDate(anchor.getDate() + sign * offset);
        const iso = toIsoDate(day);
        for (const trip of trips) {
          if (trip.arrivalDate > iso || trip.departureDate < iso) continue;
          const dayEntries = trip.entries.filter((e) => e.entryDate === iso);
          const entry = dayEntries[0] ?? null;
          const photo = (entry && trip.photos.find((p) => p.entryId === entry.id)) || trip.photos[0] || null;
          const dayNumber = Math.round((fromIsoDate(iso)!.getTime() - fromIsoDate(trip.arrivalDate)!.getTime()) / 86_400_000) + 1;
          candidates.push({ trip, yearsAgo, date: iso, exact: offset === 0, dayNumber, entry, photo });
        }
      }
      if (candidates.length > 0) break;
    }
    if (candidates.length > 0) break;
  }
  // při více cestách v jeden den má přednost ta se zápiskem a fotkou
  candidates.sort((a, b) => Number(!!b.entry) - Number(!!a.entry) || Number(!!b.photo) - Number(!!a.photo));
  return candidates[0] ?? null;
};
