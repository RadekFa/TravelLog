import { fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import Leaderboard from "../components/Leaderboard";
import AdminUsers from "../components/AdminUsers";
import { LanguageProvider } from "../context/LanguageContext";
import { AlertToastProvider } from "../context/AlertToastContext";
import { categoryOf, rarityOf } from "../services/gamificationApi";
import { describeDevice } from "../utils/device";

const mocks = vi.hoisted(() => ({
  gamification: { leaderboard: vi.fn(), level: vi.fn(), achievements: vi.fn() },
  admin: { users: vi.fn(), block: vi.fn(), unblock: vi.fn(), changeRole: vi.fn(), deleteUser: vi.fn() },
}));

vi.mock('../services/gamificationApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/gamificationApi')>()),
  gamificationApi: mocks.gamification,
}));
vi.mock('../services/adminApi', async (importOriginal) => ({
  ...(await importOriginal<typeof import('../services/adminApi')>()),
  adminApi: mocks.admin,
}));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token', user: { id: 1, role: 'ROLE_ADMIN' } }) }));

const person = (id: number, username: string) => ({ id, username, fullName: null, avatarUrl: null, relation: 'FRIEND', followsMe: 'NONE' as const });

const renderWithProviders = (ui: React.ReactElement) =>
  render(<LanguageProvider><AlertToastProvider><MemoryRouter>{ui}</MemoryRouter></AlertToastProvider></LanguageProvider>);

describe("Gamifikace – pomocné funkce", () => {
  test("vzácnost úspěchu podle podílu cestovatelů", () => {
    expect(rarityOf(80)).toBe('common');
    expect(rarityOf(25)).toBe('rare');
    expect(rarityOf(10)).toBe('epic');
    expect(rarityOf(2.4)).toBe('legendary');
  });

  test("kategorie úspěchu podle jeho typu", () => {
    expect(categoryOf('TOTAL_COUNTRIES')).toBe('explorer');
    expect(categoryOf('CONTINENT_COUNTRIES')).toBe('regions');
    expect(categoryOf('LONGEST_TRIP_DAYS')).toBe('journeys');
    expect(categoryOf('FRIENDS')).toBe('community');
  });

  test("popis zařízení z hlavičky User-Agent", () => {
    expect(describeDevice('Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/130.0 Safari/537.36 Edg/130.0'))
      .toBe('Edge · Windows');
    expect(describeDevice('Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 Version/18.0 Mobile/15E148 Safari/604.1'))
      .toBe('Safari · iOS');
    expect(describeDevice(null)).toBe('–');
  });
});

describe("Žebříček přátel", () => {
  test("seřadí cestovatele, označí přihlášeného a ukáže stupně vítězů", async () => {
    mocks.gamification.leaderboard.mockResolvedValue([
      { person: person(2, 'hans'), me: false, xp: 2400, level: 7, rank: 'traveler', countries: 9, continents: 3 },
      { person: person(1, 'eva'), me: true, xp: 1600, level: 6, rank: 'traveler', countries: 5, continents: 4 },
      { person: person(3, 'mia'), me: false, xp: 450, level: 3, rank: 'tourist', countries: 1, continents: 1 },
    ]);
    renderWithProviders(<Leaderboard />);

    const rows = await screen.findAllByRole('listitem');
    expect(rows).toHaveLength(3);
    expect(within(rows[0]).getByText('hans')).toBeInTheDocument();
    expect(within(rows[1]).getByText('eva (Ty)')).toBeInTheDocument();
    expect(within(rows[2]).getByText('Úroveň 3 · Turista · 1 stát')).toBeInTheDocument();
    expect(screen.getByText('2 400 XP')).toBeInTheDocument();
  });
});

describe("Správa uživatelů v administraci", () => {
  beforeEach(() => vi.clearAllMocks());

  test("zablokování po potvrzení zavolá API, sebe ani administrátora zablokovat nelze", async () => {
    const row = (id: number, username: string, role = 'ROLE_USER', blockedAt: string | null = null) => ({
      id, username, fullName: username, email: `${username}@x.cz`, role, createdAt: '2026-01-01T10:00:00',
      blockedAt, lastLoginAt: null, countries: 2, trips: 3,
    });
    mocks.admin.users.mockResolvedValue({ page: 0, totalPages: 1, totalElements: 3,
      items: [row(1, 'admin', 'ROLE_ADMIN'), row(5, 'karel'), row(6, 'jana', 'ROLE_ADMIN')] });
    mocks.admin.block.mockResolvedValue(undefined);
    renderWithProviders(<AdminUsers onShowLogins={vi.fn()} />);

    const rows = await screen.findAllByRole('listitem');
    expect(within(rows[0]).getByRole('button', { name: 'Zablokovat' })).toBeDisabled();
    expect(within(rows[2]).getByRole('button', { name: 'Zablokovat' })).toBeDisabled();

    fireEvent.click(within(rows[1]).getByRole('button', { name: 'Zablokovat' }));
    // potvrzovací bublina se vykresluje nad stránkou (mimo řádek), aby ji neořízl kontejner
    expect(screen.getByText('Zablokovat účet?')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Ano' }));
    await waitFor(() => expect(mocks.admin.block).toHaveBeenCalledWith('token', 5));
  });
});
