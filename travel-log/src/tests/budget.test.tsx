import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import type { Trip, TripExpense } from "../context/TripContext";
import { convert } from "../services/exchangeApi";
import { budgetState, summarize } from "../utils/budget";
import TripBudget from "../components/TripBudget";

const expense = (id: number, category: TripExpense['category'], amount: number, currency: string, note: string | null = null): TripExpense =>
  ({ id, category, amount, currency, note, createdAt: '2025-09-02T10:00:00' });

// kurzy vůči CZK: 1 CZK = 0.04 EUR (1 EUR = 25 CZK)
const RATES = { CZK: 1, EUR: 0.04 };

describe("Rozpočet – přepočet a souhrn", () => {
  test("přepočet do základní měny a chybějící kurz", () => {
    expect(convert(10, 'EUR', 'CZK', RATES)).toBe(250);
    expect(convert(500, 'CZK', 'CZK', null)).toBe(500);
    expect(convert(10, 'XYZ', 'CZK', RATES)).toBeNull();
  });

  test("souhrn sečte výdaje v jedné měně, seřadí kategorie a ohlásí chybějící kurzy", () => {
    const summary = summarize([
      expense(1, 'FOOD', 20, 'EUR'), expense(2, 'TRANSPORT', 3200, 'CZK'), expense(3, 'FOOD', 300, 'CZK'), expense(4, 'OTHER', 5, 'XYZ'),
    ], 'CZK', RATES);
    expect(summary.total).toBe(4000);
    expect(summary.byCategory).toEqual([{ category: 'TRANSPORT', amount: 3200 }, { category: 'FOOD', amount: 800 }]);
    expect(summary.missingRates).toEqual(['XYZ']);
  });

  test("stav vůči rozpočtu", () => {
    expect(budgetState(500, null)).toBe('none');
    expect(budgetState(500, 1000)).toBe('ok');
    expect(budgetState(900, 1000)).toBe('near');
    expect(budgetState(1200, 1000)).toBe('over');
  });
});

const tripsMock = vi.hoisted(() => ({ setBudget: vi.fn(), addExpense: vi.fn(async () => []), deleteExpense: vi.fn() }));
vi.mock('../context/TripContext', () => ({ useTrips: () => tripsMock }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs', homeCountry: null } }) }));
vi.mock('../context/AchievementToastContext', () => ({ useAchievementToast: () => ({ showAchievement: vi.fn() }) }));
vi.mock('../services/exchangeApi', async (original) => ({
  ...(await original<typeof import('../services/exchangeApi')>()),
  loadRates: vi.fn(async () => ({ CZK: 1, EUR: 0.04 })),
}));

const trip = (overrides: Partial<Trip> = {}): Trip => ({
  id: 9, country: { isoCode: 'it', continent: 'EU', currencyCode: 'EUR' }, arrivalDate: '2025-09-01', departureDate: '2025-09-04',
  note: null, transportMode: null, photos: [], entries: [], budgetAmount: 3000, budgetCurrency: 'CZK',
  expenses: [expense(1, 'FOOD', 100, 'EUR', 'Pizza'), expense(2, 'TRANSPORT', 1200, 'CZK')], ...overrides,
});

const renderBudget = (value: Trip) => render(<LanguageProvider><TripBudget trip={value} /></LanguageProvider>);

describe("Rozpočet – karta v detailu cesty", () => {
  beforeEach(() => vi.clearAllMocks());

  test("ukáže útratu v měně rozpočtu, překročení s ikonou a textem a kategorie", async () => {
    renderBudget(trip());
    // 100 EUR = 2 500 Kč + 1 200 Kč = 3 700 Kč, rozpočet 3 000 Kč
    expect(await screen.findByText(/Překročeno o 700/)).toBeInTheDocument();
    expect(screen.getByText(/3\s?700/, { selector: '.budget-total' })).toBeInTheDocument();
    expect(screen.getByRole('meter')).toHaveAttribute('aria-valuenow', '3700');
    expect(screen.getByLabelText(/Jídlo: .*2\s?500.*\(68 %\)/)).toBeInTheDocument();
    expect(screen.getByText('Pizza')).toBeInTheDocument();
  });

  test("nový výdaj se uloží ve zvolené kategorii a měně (výchozí měna je poslední použitá)", async () => {
    renderBudget(trip());
    fireEvent.click(screen.getByRole('radio', { name: 'Ubytování' }));
    fireEvent.change(screen.getByLabelText('Částka'), { target: { value: '89,50' } });
    fireEvent.change(screen.getByLabelText('Poznámka'), { target: { value: 'Hotel u moře' } });
    fireEvent.click(screen.getByRole('button', { name: /Přidat výdaj/ }));
    await waitFor(() => expect(tripsMock.addExpense).toHaveBeenCalledWith(9,
      { category: 'ACCOMMODATION', amount: 89.5, currency: 'CZK', note: 'Hotel u moře' }));
  });

  test("bez výdajů a rozpočtu nabídne nastavení rozpočtu", () => {
    renderBudget(trip({ budgetAmount: null, budgetCurrency: null, expenses: [] }));
    expect(screen.getByText(/Zatím žádné výdaje/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Nastavit rozpočet/ })).toBeInTheDocument();
    expect(screen.queryByRole('meter')).toBeNull();
  });
});
