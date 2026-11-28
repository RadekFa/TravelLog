import { describe, expect, test } from "vitest";
import type { TripEntry } from "../context/TripContext";
import { dayNumber, diaryProgress, diaryStops, distinctPlaces, dominantMood, entriesByDay, tripDayList } from "../utils/diary";

let nextId = 1;
const entry = (entryDate: string, extra: Partial<TripEntry> = {}): TripEntry => ({
  id: nextId++, entryDate, title: null, text: "zápis", mood: null, placeName: null, latitude: null, longitude: null, ...extra,
});

describe("Deník cesty – dny a pokrok", () => {
  test("dny cesty zahrnují příjezd i odjezd a přecházejí přes konec měsíce", () => {
    expect(tripDayList("2025-03-30", "2025-04-02")).toEqual(["2025-03-30", "2025-03-31", "2025-04-01", "2025-04-02"]);
    expect(tripDayList("2025-05-01", "2025-05-01")).toEqual(["2025-05-01"]);
    expect(dayNumber({ arrivalDate: "2025-03-30", departureDate: "2025-04-02" }, "2025-04-01")).toBe(3);
  });

  test("pokrok počítá popsané dny, ne počet zápisků", () => {
    const trip = { arrivalDate: "2025-04-01", departureDate: "2025-04-04",
      entries: [entry("2025-04-01"), entry("2025-04-01"), entry("2025-04-03")] };
    expect(diaryProgress(trip)).toEqual({ days: 4, described: 2, percent: 50, complete: false, countsForAchievement: false });
  });

  test("kompletní krátký výlet se do úspěchu nepočítá, třídenní cesta ano", () => {
    expect(diaryProgress({ arrivalDate: "2025-04-01", departureDate: "2025-04-02",
      entries: [entry("2025-04-01"), entry("2025-04-02")] }).countsForAchievement).toBe(false);
    const full = diaryProgress({ arrivalDate: "2025-04-01", departureDate: "2025-04-03",
      entries: [entry("2025-04-01"), entry("2025-04-02"), entry("2025-04-03")] });
    expect(full.complete).toBe(true);
    expect(full.countsForAchievement).toBe(true);
  });

  test("zápisky se seskupí podle dne", () => {
    const grouped = entriesByDay([entry("2025-04-01"), entry("2025-04-02"), entry("2025-04-01")]);
    expect(grouped.get("2025-04-01")).toHaveLength(2);
    expect([...grouped.keys()]).toEqual(["2025-04-01", "2025-04-02"]);
  });
});

describe("Deník cesty – města a nálady", () => {
  const lisbon = { placeName: "Lisabon", latitude: 38.72, longitude: -9.14 };
  const sintra = { placeName: "Sintra", latitude: 38.8, longitude: -9.38 };

  test("zastávky na mapě: po sobě jdoucí zápisky ze stejného města se sloučí, návrat je nová zastávka", () => {
    const entries = [entry("2025-04-01", lisbon), entry("2025-04-01", { ...lisbon, placeName: "lisabon" }),
      entry("2025-04-02", sintra), entry("2025-04-02", { placeName: "Bez souřadnic" }), entry("2025-04-03", lisbon)];
    const stops = diaryStops(entries);
    expect(stops.map((s) => [s.order, s.name])).toEqual([[1, "Lisabon"], [2, "Sintra"], [3, "Lisabon"]]);
    expect(stops[0].entryIds).toHaveLength(2);
    // různá města: Lisabon, Sintra a místo bez souřadnic
    expect(distinctPlaces(entries)).toBe(3);
  });

  test("převládající nálada; při shodě vyhrává lepší", () => {
    expect(dominantMood([entry("2025-04-01", { mood: "TIRED" }), entry("2025-04-02", { mood: "HAPPY" }), entry("2025-04-03", { mood: "TIRED" })])).toBe("TIRED");
    expect(dominantMood([entry("2025-04-01", { mood: "BAD" }), entry("2025-04-02", { mood: "AMAZING" })])).toBe("AMAZING");
    expect(dominantMood([entry("2025-04-01")])).toBeNull();
  });
});
