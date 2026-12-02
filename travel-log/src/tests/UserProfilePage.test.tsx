import { render, screen } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, test, expect, vi } from "vitest";
import UserProfilePage from "../pages/UserProfilePage";
import { LanguageProvider } from "../context/LanguageContext";
import { AlertToastProvider } from "../context/AlertToastContext";
import type { Profile } from "../services/socialApi";

const apiMock = vi.hoisted(() => ({ profile: vi.fn() }));

vi.mock('../services/socialApi', () => ({ socialApi: apiMock }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/FriendsContext', () => ({ useFriends: () => ({ incomingRequests: 0, refreshIncoming: vi.fn() }) }));
// mapa načítá GeoJSON ze serveru, v testu ji nahradíme výpisem navštívených zemí
vi.mock('../components/SimpleWorldMap', () => ({
  default: ({ visitedCodes }: { visitedCodes: Set<string> }) => <div data-testid="map">{[...visitedCodes].join(',')}</div>
}));

const baseUser = { id: 3, username: 'emma2', fullName: 'Emma Johnson', avatarUrl: null, followsMe: 'NONE' as const };

const renderProfile = (profile: Profile) => {
  apiMock.profile.mockResolvedValue(profile);
  render(
    <LanguageProvider>
      <AlertToastProvider>
        <MemoryRouter initialEntries={['/users/3']}>
          <Routes><Route path="/users/:id" element={<UserProfilePage />} /></Routes>
        </MemoryRouter>
      </AlertToastProvider>
    </LanguageProvider>
  );
};

describe("Profil jiného cestovatele", () => {
  test("neveřejný profil cizího cestovatele skryje obsah, ukáže počty a nabídne sledování", async () => {
    renderProfile({ user: { ...baseUser, relation: 'NONE' }, visible: false, registrationYear: null, trips: null, achievements: null, followers: 3, following: 1 });

    expect(await screen.findByText('Tento účet je soukromý')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Sledovat$/ })).toBeInTheDocument();
    expect(document.querySelector('.user-profile-follows')).toHaveTextContent('3 sledující · 1 sledovaný');
    expect(screen.queryByTestId('map')).toBeNull();
  });

  test("soukromý profil přítele vysvětlí, že cesty nesdílí s nikým", async () => {
    renderProfile({ user: { ...baseUser, relation: 'FRIEND' }, visible: false, registrationYear: null, trips: null, achievements: null, followers: 3, following: 1 });

    expect(await screen.findByText('Tento profil je soukromý')).toBeInTheDocument();
    expect(screen.getByText('Uživatel emma2 své cesty nesdílí s nikým.')).toBeInTheDocument();
  });

  test("viditelný profil ukáže statistiky, mapu, úspěchy a cesty s poznámkou", async () => {
    renderProfile({
      user: { ...baseUser, relation: 'FRIEND' },
      visible: true,
      registrationYear: 2019,
      followers: 5,
      following: 4,
      achievements: [{ code: 'first_step', earnedAt: '2025-06-08T21:00:00' }],
      trips: [
        { id: 1, country: { isoCode: 'fr', continent: 'EU' }, arrivalDate: '2025-06-01', departureDate: '2025-06-07', note: 'Paříž!', transportMode: null, photos: [], entries: [] },
        { id: 2, country: { isoCode: 'jp', continent: 'AS' }, arrivalDate: '2024-04-01', departureDate: '2024-04-14', note: null, transportMode: null, photos: [], entries: [] },
      ],
    });

    expect(await screen.findByText('Cestuje od roku 2019')).toBeInTheDocument();
    expect(screen.getByText('2 země')).toBeInTheDocument();
    expect(screen.getByText('2 kontinenty')).toBeInTheDocument();
    expect(screen.getByTestId('map')).toHaveTextContent('fr,jp');
    expect(screen.getByText('První krok')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Francie' })).toBeInTheDocument();
    expect(screen.getByText('Paříž!')).toBeInTheDocument();
  });
});
