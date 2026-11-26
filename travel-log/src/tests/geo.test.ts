import { describe, test, expect } from "vitest";
import { distanceKm, routeDistanceKm, routeViewport } from "../utils/geo";
import { countryCentroids } from "../data/countryCentroids";
import { translationsData } from "../data/translations";

describe("Výpočty pro plánované trasy", () => {
  test("vzdušná vzdálenost Praha – Vídeň je přibližně 252 km", () => {
    expect(distanceKm([50.08, 14.42], [48.21, 16.37])).toBeCloseTo(252, -1);
  });

  test("délka trasy je součet úseků mezi po sobě jdoucími státy", () => {
    const direct = routeDistanceKm(["cz", "at"]) + routeDistanceKm(["at", "hu"]);
    expect(routeDistanceKm(["cz", "at", "hu"])).toBeCloseTo(direct, -1);
  });

  test("jedna zastávka nebo neznámý stát nepřidá žádnou vzdálenost", () => {
    expect(routeDistanceKm(["cz"])).toBe(0);
    expect(routeDistanceKm(["cz", "zz"])).toBe(0);
  });

  test("krátká trasa se přiblíží víc než trasa přes celý svět", () => {
    const balkans = routeViewport(["hr", "ba", "me", "al"]);
    const world = routeViewport(["cz", "au", "br"]);
    expect(balkans.zoom).toBeGreaterThan(world.zoom);
    expect(balkans.center[0]).toBeGreaterThan(14);
    expect(balkans.center[0]).toBeLessThan(21);
  });

  test("každý stát aplikace má souřadnice pro mapu", () => {
    const missing = Object.keys(translationsData.en.countries).filter((code) => !countryCentroids[code]);
    expect(missing).toEqual([]);
  });
});
