import { describe, expect, test } from "vitest";
import type { Trip } from "../context/TripContext";
import { EMPTY_TRIP_FILTER, filterTrips, isFiltered, tripYears } from "../utils/tripFilters";

const trip = (id: number, isoCode: string, continent: string, arrivalDate: string, departureDate: string, extra: Partial<Trip> = {}): Trip => ({
  id, country: { isoCode, continent }, arrivalDate, departureDate, note: null, transportMode: null, photos: [], entries: [], ...extra,
});

const TRIPS = [
  trip(1, "is", "EU", "2026-11-14", "2026-11-19"),
  trip(2, "jp", "AS", "2026-10-10", "2026-10-24", { photos: [{ id: 1 }, { id: 2 }] as Trip["photos"] }),
  trip(3, "dk", "EU", "2025-10-02", "2025-10-09", {
    entries: [{ id: 1, entryDate: "2025-10-03", title: "Nyhavn", text: null, mood: null, placeName: "Kodaň", latitude: null, longitude: null }],
  }),
];
const NAMES: Record<string, string[]> = { is: ["Island", "Reykjavík"], jp: ["Japonsko", "Tokio"], dk: ["Dánsko", "Kodaň"] };
const run = (change: Partial<typeof EMPTY_TRIP_FILTER>) =>
  filterTrips(TRIPS, { ...EMPTY_TRIP_FILTER, ...change }, (iso) => NAMES[iso]).map((t) => t.id);

describe("Filtrování a řazení cest", () => {
  test("hledá ve státu, hlavním městě i v deníku bez ohledu na diakritiku", () => {
    expect(run({ query: "reykjavik" })).toEqual([1]);
    expect(run({ query: "nyhavn" })).toEqual([3]);
    expect(run({ query: "kodan" })).toEqual([3]);
    expect(run({ query: "  " })).toEqual([1, 2, 3]);
  });

  test("rok a kontinent; roky od nejnovějšího", () => {
    expect(run({ year: "2025" })).toEqual([3]);
    expect(run({ continent: "EU" })).toEqual([1, 3]);
    expect(tripYears(TRIPS)).toEqual(["2026", "2025"]);
    expect(isFiltered(EMPTY_TRIP_FILTER)).toBe(false);
    expect(isFiltered({ ...EMPTY_TRIP_FILTER, sort: "oldest" })).toBe(false);
    expect(isFiltered({ ...EMPTY_TRIP_FILTER, year: "2025" })).toBe(true);
  });

  test("řazení: nejnovější, nejstarší, nejdelší a podle počtu fotek", () => {
    expect(run({})).toEqual([1, 2, 3]);
    expect(run({ sort: "oldest" })).toEqual([3, 2, 1]);
    expect(run({ sort: "longest" })).toEqual([2, 3, 1]);
    expect(run({ sort: "photos" })).toEqual([2, 1, 3]);
  });
});
