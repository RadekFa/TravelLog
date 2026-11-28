// Razítka do cestovního pasu: jedno za každý navštívený stát (první návštěva), vzhled odvozený z ISO kódu.
import type { Trip } from '../context/TripContext';
import { startedTrips, todayIso } from './tripStatus';

export type StampShape = 'circle' | 'rect' | 'oval';

export interface PassportStamp {
  isoCode: string;
  continent: string;
  firstVisit: string;   // den příjezdu první cesty
  visits: number;
  shape: StampShape;
  tone: 0 | 1 | 2;      // odstín inkoustu (tmavě modrá, azurová, ocelová)
  rotation: number;     // natočení ve stupních, stejné při každém zobrazení
}

const SHAPES: StampShape[] = ['circle', 'rect', 'oval'];

// jednoduchý deterministický hash, aby razítko vypadalo pokaždé stejně
const hash = (text: string): number => {
  let value = 7;
  for (const char of text) value = (value * 31 + char.charCodeAt(0)) % 100_003;
  return value;
};

// razítka v pořadí první návštěvy (jen cesty, které už začaly)
export const passportStamps = (trips: Pick<Trip, 'country' | 'arrivalDate' | 'departureDate'>[], today = todayIso()): PassportStamp[] => {
  const byCountry = new Map<string, { continent: string; first: string; visits: number }>();
  for (const trip of startedTrips(trips, today)) {
    const current = byCountry.get(trip.country.isoCode);
    if (!current) {
      byCountry.set(trip.country.isoCode, { continent: trip.country.continent, first: trip.arrivalDate, visits: 1 });
    } else {
      current.visits++;
      if (trip.arrivalDate < current.first) current.first = trip.arrivalDate;
    }
  }
  return [...byCountry.entries()]
    .map(([isoCode, data]) => {
      const h = hash(isoCode);
      return {
        isoCode,
        continent: data.continent,
        firstVisit: data.first,
        visits: data.visits,
        shape: SHAPES[h % SHAPES.length],
        tone: (h % 3) as 0 | 1 | 2,
        rotation: (h % 29) - 14,
      };
    })
    .sort((a, b) => a.firstVisit.localeCompare(b.firstVisit) || a.isoCode.localeCompare(b.isoCode));
};

// rozdělení razítek na stránky pasu
export const passportPages = <T>(items: T[], perPage: number): T[][] => {
  const pages: T[][] = [];
  for (let i = 0; i < items.length; i += perPage) pages.push(items.slice(i, i + perPage));
  return pages;
};
