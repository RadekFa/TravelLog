import { beforeEach, describe, expect, test } from "vitest";
import { CELEBRATIONS, getCelebrationChoice, setCelebrationChoice } from "../utils/celebrations";
import { zoomForArea } from "../utils/geo";
import { transportIcons } from "../data/transport";
import { TRANSPORT_MODES } from "../context/TripContext";
import { cropTransform } from "../utils/image";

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

describe("Ořez profilové fotky", () => {
  test("posun v náhledu se na plátně jen přepočte na jeho velikost, nenásobí se přiblížením", () => {
    // maska 220 px, plátno 440 px (poměr 2), přiblížení 2,5×, posun náhledu o 20 px doprava
    expect(cropTransform(440, 220, 2.5, { x: 20, y: -10 })).toEqual({ translateX: 260, translateY: 200, scale: 5 });
  });

  test("bez posunu a přiblížení je střed fotky uprostřed plátna", () => {
    expect(cropTransform(400, 220, 1, { x: 0, y: 0 })).toEqual({ translateX: 200, translateY: 200, scale: 400 / 220 });
  });
});

