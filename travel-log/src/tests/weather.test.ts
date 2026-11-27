import { describe, test, expect } from "vitest";
import { conditionFromCode, parseWeather, temperatureColor } from "../services/weatherApi";
import { mapScaleFor } from "../utils/geo";
import { formatDateRange, tripDays } from "../utils/format";

const hours = (from: number, count: number) =>
  Array.from({ length: count }, (_, i) => `2026-11-27T${String(from + i).padStart(2, "0")}:00`);

const response = {
  current: { time: "2026-11-27T14:15", temperature_2m: 7.6, apparent_temperature: 4.2, relative_humidity_2m: 81.4,
    wind_speed_10m: 12.5, weather_code: 61, is_day: 1 },
  hourly: { time: hours(0, 24), temperature_2m: Array.from({ length: 24 }, (_, i) => i), weather_code: Array(24).fill(3), is_day: Array(24).fill(1) },
  daily: { time: ["2026-11-27", "2026-11-28"], weather_code: [61, 0], temperature_2m_max: [8.4, 10.6], temperature_2m_min: [2.2, -1.6],
    sunrise: ["2026-11-27T07:31", "2026-11-28T07:32"], sunset: ["2026-11-27T16:03", "2026-11-28T16:02"],
    uv_index_max: [1.2, null], precipitation_probability_max: [80, null] },
};

describe("Počasí", () => {
  test("kódy WMO převede na zjednodušené stavy", () => {
    expect(conditionFromCode(0)).toBe("clear");
    expect(conditionFromCode(2)).toBe("partly");
    expect(conditionFromCode(45)).toBe("fog");
    expect(conditionFromCode(53)).toBe("drizzle");
    expect(conditionFromCode(81)).toBe("rain");
    expect(conditionFromCode(75)).toBe("snow");
    expect(conditionFromCode(96)).toBe("thunder");
  });

  test("hodinová předpověď začíná aktuální hodinou a hodnoty se zaokrouhlí", () => {
    const weather = parseWeather(response);
    expect(weather.current).toMatchObject({ temperature: 8, feelsLike: 4, humidity: 81, condition: "rain", isDay: true });
    expect(weather.hourly[0].time).toBe("2026-11-27T14:00");
    expect(weather.hourly).toHaveLength(10);
    expect(weather.daily[1]).toMatchObject({ min: -2, max: 11, condition: "clear", precipitationChance: null });
    expect(weather.today).toMatchObject({ min: 2, max: 8, uvIndex: 1 });
  });

  test("barva teploty přechází od studené k teplé", () => {
    expect(temperatureColor(-30)).toBe("rgb(94,92,230)");
    expect(temperatureColor(20)).toBe("rgb(255,214,10)");
    expect(temperatureColor(15)).toBe("rgb(152,212,49)");
  });
});

describe("Mapa polohy státu", () => {
  test("velký stát se zobrazí menším měřítkem než malý a měřítko má meze", () => {
    expect(mapScaleFor(17_098_242, 60)).toBeLessThan(mapScaleFor(78_866, 49.8));
    expect(mapScaleFor(0.44, 41.9)).toBe(9000);
    expect(mapScaleFor(17_098_242, 89)).toBe(220);
  });
});

describe("Termín cesty", () => {
  test("délka cesty počítá den příjezdu i odjezdu", () => {
    expect(tripDays("2025-05-03", "2025-05-09")).toBe(7);
    expect(tripDays("2025-05-03", "2025-05-03")).toBe(1);
  });

  test("rozsah dat se zformátuje podle jazyka", () => {
    expect(formatDateRange("2025-05-03", "2025-05-03", "en")).toBe("May 3, 2025");
    expect(formatDateRange("2025-05-03", "2025-05-09", "en")).toMatch(/May 3\s*–\s*9, 2025/);
  });
});
