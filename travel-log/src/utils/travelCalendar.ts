// Kalendář cestování: které dny roku jsi byl na cestě, po týdnech jako mřížka a souhrny po měsících.
import type { Trip } from '../context/TripContext';
import { fromIsoDate, toIsoDate } from './date';
import { startedTrips, todayIso } from './tripStatus';

export type DayLevel = 0 | 1 | 2;   // 0 doma, 1 na cestě, 2 na cestě a se zápiskem v deníku

export interface CalendarDay {
  date: string;
  level: DayLevel;
  countries: string[];   // ISO kódy států, kde jsi ten den byl
  future: boolean;
}

export interface CalendarYear {
  weeks: (CalendarDay | null)[][];   // sloupce po týdnech (pondělí až neděle), null = den mimo rok
  months: number[];                  // počet dní na cestě v jednotlivých měsících
  travelDays: number;
  longestStreak: number;
  countries: number;
}

// roky, ve kterých jsi cestoval (a letošek), od nejnovějšího
export const calendarYears = (trips: Pick<Trip, 'arrivalDate' | 'departureDate'>[], today = todayIso()): number[] => {
  const years = new Set<number>([Number(today.slice(0, 4))]);
  for (const trip of startedTrips(trips, today)) {
    for (let y = Number(trip.arrivalDate.slice(0, 4)); y <= Number(trip.departureDate.slice(0, 4)); y++) years.add(y);
  }
  return [...years].filter((y) => y <= Number(today.slice(0, 4))).sort((a, b) => b - a);
};

export const buildCalendar = (trips: Trip[], year: number, today = todayIso()): CalendarYear => {
  // den -> státy a zda je k němu zápisek (budoucí dny naplánovaných cest se nepočítají)
  const dayInfo = new Map<string, { countries: Set<string>; entry: boolean }>();
  for (const trip of startedTrips(trips, today)) {
    const entryDays = new Set(trip.entries.map((e) => e.entryDate));
    const end = trip.departureDate < today ? trip.departureDate : today;
    for (const day = fromIsoDate(trip.arrivalDate)!; toIsoDate(day) <= end; day.setDate(day.getDate() + 1)) {
      const iso = toIsoDate(day);
      if (!iso.startsWith(String(year))) continue;
      const info = dayInfo.get(iso) ?? { countries: new Set<string>(), entry: false };
      info.countries.add(trip.country.isoCode);
      info.entry ||= entryDays.has(iso);
      dayInfo.set(iso, info);
    }
  }

  const weeks: (CalendarDay | null)[][] = [];
  const months = new Array(12).fill(0);
  const allCountries = new Set<string>();
  let week: (CalendarDay | null)[] = [];
  let streak = 0;
  let longestStreak = 0;
  const first = new Date(year, 0, 1);
  // týden začíná pondělím: doplnění prázdných dní před 1. lednem
  for (let i = 0; i < (first.getDay() + 6) % 7; i++) week.push(null);

  for (const day = new Date(first); day.getFullYear() === year; day.setDate(day.getDate() + 1)) {
    const iso = toIsoDate(day);
    const info = dayInfo.get(iso);
    const level: DayLevel = info ? (info.entry ? 2 : 1) : 0;
    week.push({ date: iso, level, countries: info ? [...info.countries] : [], future: iso > today });
    if (info) {
      months[day.getMonth()]++;
      info.countries.forEach((c) => allCountries.add(c));
      streak++;
      longestStreak = Math.max(longestStreak, streak);
    } else {
      streak = 0;
    }
    if (week.length === 7) {
      weeks.push(week);
      week = [];
    }
  }
  if (week.length > 0) {
    while (week.length < 7) week.push(null);
    weeks.push(week);
  }

  return { weeks, months, travelDays: dayInfo.size, longestStreak, countries: allCountries.size };
};
