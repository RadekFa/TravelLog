import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import type { Trip } from "../context/TripContext";
import { passportPages, passportStamps } from "../utils/passport";
import { findMemory } from "../utils/memories";
import { buildCalendar, calendarYears } from "../utils/travelCalendar";
import OnThisDay from "../components/OnThisDay";

let nextId = 1;
const trip = (isoCode: string, arrivalDate: string, departureDate: string, overrides: Partial<Trip> = {}): Trip => ({
  id: nextId++, country: { isoCode, continent: 'EU' }, arrivalDate, departureDate, note: null, transportMode: null,
  photos: [], entries: [], ...overrides,
});

describe("Cestovní pas", () => {
  test("razítko za každý stát s první návštěvou a počtem návštěv; budoucí cesta se nepočítá", () => {
    const stamps = passportStamps([
      trip('it', '2025-07-01', '2025-07-05'), trip('fr', '2024-03-01', '2024-03-04'),
      trip('it', '2023-05-10', '2023-05-12'), trip('jp', '2099-01-01', '2099-01-05'),
    ], '2026-11-28');
    expect(stamps.map((s) => [s.isoCode, s.firstVisit, s.visits])).toEqual([['it', '2023-05-10', 2], ['fr', '2024-03-01', 1]]);
  });

  test("vzhled razítka je pro stát pokaždé stejný a stránky se dělí po zadaném počtu", () => {
    const [a] = passportStamps([trip('pt', '2025-01-01', '2025-01-02')], '2026-01-01');
    const [b] = passportStamps([trip('pt', '2020-06-01', '2020-06-02')], '2026-01-01');
    expect([a.shape, a.tone, a.rotation]).toEqual([b.shape, b.tone, b.rotation]);
    expect(a.rotation).toBeGreaterThanOrEqual(-14);
    expect(a.rotation).toBeLessThanOrEqual(14);
    expect(passportPages([1, 2, 3, 4, 5], 2)).toEqual([[1, 2], [3, 4], [5]]);
  });
});

describe("Před rokem jsi byl…", () => {
  const today = new Date(2026, 10, 28);

  test("najde cestu přesně dnes před lety se zápiskem z toho dne a jeho fotkou", () => {
    const usa = trip('us', '2025-11-26', '2025-11-30', {
      entries: [{ id: 5, entryDate: '2025-11-28', title: 'Díkůvzdání', text: 'Krocan v New Yorku', mood: null, placeName: 'New York', latitude: null, longitude: null }],
      photos: [{ id: 1, url: '/a.jpg', caption: null, createdAt: '', entryId: null }, { id: 2, url: '/b.jpg', caption: null, createdAt: '', entryId: 5 }],
    });
    const memory = findMemory([trip('fr', '2023-11-27', '2023-11-29'), usa], today)!;
    expect(memory.trip.id).toBe(usa.id);
    expect(memory.yearsAgo).toBe(1);
    expect(memory.exact).toBe(true);
    expect(memory.dayNumber).toBe(3);
    expect(memory.entry?.title).toBe('Díkůvzdání');
    expect(memory.photo?.id).toBe(2);
  });

  test("bez přesné shody vezme cestu ze stejného týdne, mimo týden nic", () => {
    expect(findMemory([trip('at', '2024-12-01', '2024-12-02')], today)).toMatchObject({ yearsAgo: 2, exact: false, date: '2024-12-01' });
    expect(findMemory([trip('at', '2025-12-10', '2025-12-12')], today)).toBeNull();
    expect(findMemory([], today)).toBeNull();
  });
});

describe("Kalendář cestování", () => {
  test("dny na cestě, zápisky, měsíce a nejdelší série; dny po dnešku se nepočítají", () => {
    const trips = [
      trip('it', '2026-01-30', '2026-02-02', { entries: [{ id: 1, entryDate: '2026-02-01', title: null, text: 'x', mood: null, placeName: null, latitude: null, longitude: null }] }),
      trip('si', '2026-02-02', '2026-02-03'),
      trip('hr', '2026-11-27', '2026-12-05'),
    ];
    const calendar = buildCalendar(trips, 2026, '2026-11-28');
    // 30. 1. – 3. 2. (5 dní) + 27.–28. 11. (2 dny, zbytek cesty je v budoucnu)
    expect(calendar.travelDays).toBe(7);
    expect(calendar.longestStreak).toBe(5);
    expect(calendar.countries).toBe(3);
    expect(calendar.months[0]).toBe(2);
    expect(calendar.months[1]).toBe(3);
    expect(calendar.months[10]).toBe(2);
    const days = calendar.weeks.flat().filter(Boolean);
    expect(days).toHaveLength(365);
    expect(days.find((d) => d!.date === '2026-02-01')?.level).toBe(2);
    expect(days.find((d) => d!.date === '2026-02-02')?.countries.sort()).toEqual(['it', 'si']);
    // 1. 1. 2026 je čtvrtek: první týden začíná třemi prázdnými dny
    expect(calendar.weeks[0].slice(0, 3)).toEqual([null, null, null]);
  });

  test("nabídka roků: letošek a roky s cestami od nejnovějšího", () => {
    expect(calendarYears([trip('it', '2023-12-30', '2024-01-02'), trip('jp', '2099-01-01', '2099-01-02')], '2026-11-28')).toEqual([2026, 2024, 2023]);
  });
});

vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
const tripsMock = vi.hoisted(() => ({ trips: [] as Trip[] }));
vi.mock('../context/TripContext', () => ({ useTrips: () => tripsMock }));

describe("Karta vzpomínky", () => {
  test("ukáže stát, kolikátý den cesty to byl a úryvek zápisku", () => {
    const now = new Date();
    const lastYear = new Date(now.getFullYear() - 1, now.getMonth(), now.getDate());
    const iso = (d: Date) => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;
    tripsMock.trips = [trip('pt', iso(lastYear), iso(lastYear), {
      entries: [{ id: 9, entryDate: iso(lastYear), title: null, text: 'Západ slunce nad Lisabonem', mood: null, placeName: 'Lisabon', latitude: null, longitude: null }],
    })];
    render(<LanguageProvider><MemoryRouter><OnThisDay /></MemoryRouter></LanguageProvider>);
    expect(screen.getByText('Dnes před 1 rokem')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Vzpomínka: Portugalsko/ })).toBeInTheDocument();
    expect(screen.getByText('Západ slunce nad Lisabonem')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: 'Otevřít vzpomínku' })).toHaveAttribute('href', `/trips/${tripsMock.trips[0].id}`);
  });
});
