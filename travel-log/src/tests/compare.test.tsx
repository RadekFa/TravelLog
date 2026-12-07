import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import type { Trip } from "../context/TripContext";
import { compareCountries, togetherSuggestions } from "../utils/compare";
import FriendCompare from "../components/FriendCompare";

describe("Srovnání map – výpočet", () => {
  test("společné státy, jen moje, jen přítelovy a shoda jako podíl společných ze všech", () => {
    const result = compareCountries(new Set(['fr', 'it', 'es', 'de']), new Set(['it', 'de', 'jp', 'us']));
    expect(result.both).toEqual(['de', 'it']);
    expect(result.onlyMine).toEqual(['es', 'fr']);
    expect(result.onlyTheirs).toEqual(['jp', 'us']);
    // 2 společné ze 6 různých
    expect(result.similarity).toBe(33);
    expect(compareCountries(new Set(), new Set()).similarity).toBe(0);
  });

  test("tipy na společnou cestu: jen státy, kde nebyl ani jeden, od nejbližšího", () => {
    const tips = togetherSuggestions(new Set(['cz']), new Set(['at']), ['cz', 'at', 'sk', 'hu', 'jp', 'au'], 3);
    expect(tips.map((t) => t.isoCode)).toEqual(['sk', 'hu', 'jp']);
    expect(tips[0].km).toBeLessThan(tips[2].km);
    expect(togetherSuggestions(new Set(), new Set(), ['cz'])).toEqual([]);
  });
});

vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AlertToastContext', () => ({ useAlertToast: () => ({ showAlert: vi.fn() }) }));
vi.mock('../context/TripContext', () => ({
  useTrips: () => ({ trips: [
    { id: 1, country: { isoCode: 'it', continent: 'EU' }, arrivalDate: '2025-05-01', departureDate: '2025-05-05' },
    { id: 2, country: { isoCode: 'fr', continent: 'EU' }, arrivalDate: '2024-05-01', departureDate: '2024-05-05' },
    // naplánovaná cesta se do srovnání nepočítá
    { id: 3, country: { isoCode: 'jp', continent: 'AS' }, arrivalDate: '2099-05-01', departureDate: '2099-05-05' },
  ] as unknown as Trip[] }),
}));
vi.mock('react-simple-maps', () => ({
  ComposableMap: ({ children }: { children: React.ReactNode }) => <svg>{children}</svg>,
  Geographies: () => null,
  Geography: () => null,
}));

describe("Srovnání map – karta na profilu přítele", () => {
  test("ukáže shodu, legendu s počty a seznamy států", () => {
    render(<LanguageProvider><MemoryRouter><FriendCompare friendName="ema" friendCountries={new Set(['it', 'jp'])} /></MemoryRouter></LanguageProvider>);
    // společná je jen Itálie ze tří států (it, fr, jp)
    expect(screen.getByText('33 %')).toBeInTheDocument();
    expect(screen.getByText('Oba · 1')).toBeInTheDocument();
    expect(screen.getByText('Jen ema · 1')).toBeInTheDocument();
    const theirs = screen.getByRole('heading', { name: /Kam tě může vzít ema/ }).parentElement!;
    expect(within(theirs).getByRole('link', { name: /Japonsko/ })).toHaveAttribute('href', '/country/jp');
    expect(within(theirs).getByRole('button', { name: 'Chci navštívit' })).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: /Tip na společnou cestu/ })).toBeInTheDocument();
  });
});
