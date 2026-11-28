import { render, screen } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { afterEach, beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import type { Trip } from "../context/TripContext";
import TripCountdown from "../components/TripCountdown";
import { countdownTo, daysBetween, plannedTrips, startedTrips, tripStatus } from "../utils/tripStatus";

vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));

const TODAY = '2026-11-28';
const dated = (arrivalDate: string, departureDate: string) => ({ arrivalDate, departureDate });

describe("Plánované cesty – stav podle data", () => {
  test("cesta je naplánovaná, probíhající, nebo proběhlá", () => {
    expect(tripStatus(dated('2026-12-02', '2026-12-04'), TODAY)).toBe('planned');
    expect(tripStatus(dated('2026-11-28', '2026-11-30'), TODAY)).toBe('ongoing');
    expect(tripStatus(dated('2026-11-20', '2026-11-28'), TODAY)).toBe('ongoing');
    expect(tripStatus(dated('2026-10-01', '2026-10-10'), TODAY)).toBe('past');
  });

  test("navštívené jsou jen cesty, které začaly; naplánované se řadí od nejbližší", () => {
    const trips = [dated('2027-03-01', '2027-03-05'), dated('2026-10-01', '2026-10-10'), dated('2026-12-02', '2026-12-04'), dated('2026-11-28', '2026-11-29')];
    expect(startedTrips(trips, TODAY).map((t) => t.arrivalDate)).toEqual(['2026-10-01', '2026-11-28']);
    expect(plannedTrips(trips, TODAY).map((t) => t.arrivalDate)).toEqual(['2026-12-02', '2027-03-01']);
  });

  test("dny do odjezdu i přes konec měsíce a odpočet do půlnoci dne příjezdu", () => {
    expect(daysBetween(TODAY, '2026-12-02')).toBe(4);
    expect(countdownTo('2026-12-02', new Date(2026, 10, 28, 21, 30))).toEqual({ days: 3, hours: 2, minutes: 30, total: expect.any(Number) });
    expect(countdownTo('2026-11-01', new Date(2026, 10, 28)).total).toBe(0);
  });
});

const trip = (overrides: Partial<Trip>): Trip => ({
  id: 7, country: { isoCode: 'al', continent: 'EU' }, arrivalDate: '2026-12-02', departureDate: '2026-12-04',
  note: null, transportMode: null, photos: [], entries: [], ...overrides,
});

const renderCountdown = (value: Trip) =>
  render(<LanguageProvider><MemoryRouter><TripCountdown trip={value} /></MemoryRouter></LanguageProvider>);

describe("Plánované cesty – karta na hlavní stránce", () => {
  beforeEach(() => { vi.useFakeTimers({ toFake: ['Date'] }); vi.setSystemTime(new Date(2026, 10, 28, 9, 0)); });
  afterEach(() => vi.useRealTimers());

  test("naplánovaná cesta ukáže odpočet dní, hodin a minut", () => {
    renderCountdown(trip({}));
    expect(screen.getByRole('heading', { name: /Za 4 dny: Albánie/ })).toBeInTheDocument();
    expect(screen.getByRole('timer')).toHaveTextContent('03dní15hodin00minut');
    expect(screen.getByRole('link', { name: 'Detail cesty' })).toHaveAttribute('href', '/trips/7');
  });

  test("probíhající cesta vybídne k zápisu do deníku", () => {
    renderCountdown(trip({ arrivalDate: '2026-11-27', departureDate: '2026-11-30' }));
    expect(screen.getByRole('heading', { name: /Albánie – den 2 z 4/ })).toBeInTheDocument();
    expect(screen.queryByRole('timer')).not.toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Zapsat dnešek do deníku/ })).toBeInTheDocument();
  });
});
