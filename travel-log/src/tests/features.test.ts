import { beforeEach, describe, expect, test } from "vitest";
import { CELEBRATIONS, getCelebrationChoice, setCelebrationChoice } from "../utils/celebrations";
import { zoomForArea } from "../utils/geo";
import { transportIcons } from "../data/transport";
import { TRANSPORT_MODES } from "../context/TripContext";

describe("Oslavy uložení cesty", () => {
  beforeEach(() => localStorage.clear());

  test("bez uložené volby se oslava vybírá náhodně, volba se pamatuje", () => {
    expect(getCelebrationChoice()).toBe('random');
    setCelebrationChoice('stamp');
    expect(getCelebrationChoice()).toBe('stamp');
  });

  test("neznámá uložená hodnota se ignoruje", () => {
    localStorage.setItem('celebration', 'rocket');
    expect(getCelebrationChoice()).toBe('random');
    expect(CELEBRATIONS).toHaveLength(5);
  });
});

describe("Kam příště? – přiblížení na zasažený stát", () => {
  test("velký stát se přiblíží méně než malý a přiblížení má meze", () => {
    expect(zoomForArea(17_098_242)).toBe(2);
    expect(zoomForArea(551_695)).toBeCloseTo(2.69, 1);
    expect(zoomForArea(316)).toBe(8);
  });
});

describe("Způsob dopravy", () => {
  test("každý způsob dopravy má ikonu", () => {
    for (const mode of TRANSPORT_MODES) expect(transportIcons[mode]).toBeDefined();
  });
});
