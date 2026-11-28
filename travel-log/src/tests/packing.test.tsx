import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import type { Trip } from "../context/TripContext";
import { packingQuantity, seasonalWeather, suggestPacking } from "../data/packingTemplates";
import TripPacking from "../components/TripPacking";

const base = { days: 2, transport: null, abroad: false, warm: false, cold: false, rain: false };

describe("Balicí seznam – pravidla návrhu", () => {
  test("základ vždy, cizina přidá pas místo občanky a adaptér", () => {
    const home = suggestPacking(base).map((s) => s.code);
    expect(home).toContain('id_card');
    expect(home).toContain('toothbrush');
    expect(home).not.toContain('passport');
    const abroad = suggestPacking({ ...base, abroad: true }).map((s) => s.code);
    expect(abroad).toContain('passport');
    expect(abroad).toContain('adapter');
    expect(abroad).not.toContain('id_card');
  });

  test("počasí, délka a doprava přidají své položky bez duplicit s uvedeným důvodem", () => {
    const list = suggestPacking({ ...base, days: 7, transport: 'BIKE', warm: true, rain: true });
    const codes = list.map((s) => s.code);
    expect(codes).toEqual(expect.arrayContaining(['sunscreen', 'umbrella', 'power_bank', 'helmet']));
    // láhev na vodu patří k teplu i ke kolu, v návrhu je jen jednou (u prvního důvodu)
    expect(codes.filter((c) => c === 'water_bottle')).toHaveLength(1);
    expect(list.find((s) => s.code === 'water_bottle')?.reason).toBe('warm');
    expect(suggestPacking({ ...base, transport: 'PLANE' }).map((s) => s.code)).toContain('liquids_bag');
  });

  test("počet kusů podle délky cesty (nejvýš 7) a odhad počasí podle ročního období", () => {
    expect(packingQuantity('socks', 4)).toBe(4);
    expect(packingQuantity('socks', 14)).toBe(7);
    expect(packingQuantity('passport', 4)).toBeNull();
    // červenec: v Římě teplo, v Buenos Aires zima; Bangkok je teplý vždy
    expect(seasonalWeather(6, 41.9)).toEqual({ warm: true, cold: false });
    expect(seasonalWeather(6, -34.6)).toEqual({ warm: false, cold: true });
    expect(seasonalWeather(0, 13.7).warm).toBe(true);
  });
});

const tripsMock = vi.hoisted(() => ({ addPackingItems: vi.fn(async () => {}), setPacked: vi.fn(async () => []), deletePackingItem: vi.fn() }));
vi.mock('../context/TripContext', () => ({ useTrips: () => tripsMock }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs', homeCountry: null } }) }));
vi.mock('../context/AchievementToastContext', () => ({ useAchievementToast: () => ({ showAchievement: vi.fn() }) }));
vi.mock('../services/weatherApi', () => ({ fetchWeather: vi.fn(() => new Promise(() => {})) }));

const trip = (overrides: Partial<Trip> = {}): Trip => ({
  id: 4, country: { isoCode: 'it', continent: 'EU' }, arrivalDate: '2099-07-10', departureDate: '2099-07-14',
  note: null, transportMode: 'PLANE', photos: [], entries: [], packing: [], ...overrides,
});

const renderPacking = (value: Trip) => render(<LanguageProvider><TripPacking trip={value} /></LanguageProvider>);

describe("Balicí seznam – karta", () => {
  beforeEach(() => vi.clearAllMocks());

  test("prázdný seznam nabídne návrh podle cesty a vybrané položky přidá najednou", async () => {
    renderPacking(trip());
    // let + cizina (domov neznáme) + léto v Itálii
    expect(screen.getByText('Letadlo')).toBeInTheDocument();
    expect(screen.getByText(/Odhad podle ročního období/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Ponožky ×5/ })).toHaveAttribute('aria-pressed', 'true');
    const total = Number(screen.getByText(/^Přidat \d+ položek$/).textContent!.match(/\d+/)![0]);
    fireEvent.click(screen.getByRole('button', { name: /Plavky/ }));
    // odznačená položka se z výběru odebere
    const add = screen.getByText(`Přidat ${total - 1} položek`).closest('button')!;
    fireEvent.click(add);
    await waitFor(() => expect(tripsMock.addPackingItems).toHaveBeenCalled());
    const [, items] = tripsMock.addPackingItems.mock.calls[0] as unknown as [number, { code: string }[]];
    expect(items.map((i) => i.code)).toContain('passport');
    expect(items.map((i) => i.code)).not.toContain('swimsuit');
  });

  test("odškrtnutí položky a vlastní položka", async () => {
    renderPacking(trip({ packing: [
      { id: 1, category: 'DOCUMENTS', code: 'passport', label: null, packed: true },
      { id: 2, category: 'OTHER', code: null, label: 'Šnorchl', packed: false },
    ] }));
    expect(screen.getByText('Sbaleno 1 z 2')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('checkbox', { name: 'Šnorchl' }));
    await waitFor(() => expect(tripsMock.setPacked).toHaveBeenCalledWith(4, 2, true));
    fireEvent.change(screen.getByPlaceholderText(/Vlastní položka/), { target: { value: 'Ploutve' } });
    fireEvent.click(screen.getByRole('button', { name: /^Přidat$/ }));
    await waitFor(() => expect(tripsMock.addPackingItems).toHaveBeenCalledWith(4, [{ category: 'OTHER', label: 'Ploutve' }]));
  });
});
