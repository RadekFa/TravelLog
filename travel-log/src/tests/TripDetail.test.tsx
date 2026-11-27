import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, test, expect, vi, beforeEach } from "vitest";
import TripDetail from "../pages/TripDetail";
import { LanguageProvider } from "../context/LanguageContext";
import type { Trip } from "../context/TripContext";

const settingsMock = vi.hoisted(() => ({ language: 'cs' }));
const tripsMock = vi.hoisted(() => ({
  trips: [] as Trip[],
  loading: false,
  uploadPhotos: vi.fn(),
  updatePhotoCaption: vi.fn(),
  deletePhoto: vi.fn(),
}));

vi.mock('../context/SettingsContext', () => ({
  useSettings: () => ({ settings: settingsMock })
}));
vi.mock('../context/TripContext', () => ({
  useTrips: () => tripsMock
}));
vi.mock('../context/FriendsContext', () => ({
  useFriends: () => ({ incomingRequests: 0, refreshIncoming: vi.fn() })
}));
vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ token: 'token', user: { id: 31, role: 'ROLE_USER' } })
}));

const trip = (overrides: Partial<Trip> = {}): Trip => ({
  id: 5,
  country: { isoCode: 'fr', continent: 'EU' },
  arrivalDate: '2025-06-01',
  departureDate: '2025-06-07',
  transportMode: null,
  note: 'Paříž a Versailles.',
  photos: [
    { id: 1, url: '/api/files/users/1/trips/5/a.jpg?expires=1&sig=x', caption: 'Eiffelova věž', createdAt: '2025-06-08T10:00:00' },
    { id: 2, url: '/api/files/users/1/trips/5/b.jpg?expires=1&sig=y', caption: null, createdAt: '2025-06-08T10:01:00' },
  ],
  ...overrides,
});

const renderAt = (path: string) =>
  render(
    <LanguageProvider>
      <MemoryRouter initialEntries={[path]}>
        <Routes>
          <Route path="/trips/:id" element={<TripDetail />} />
        </Routes>
      </MemoryRouter>
    </LanguageProvider>
  );

describe("Detail cesty", () => {
  beforeEach(() => {
    tripsMock.trips = [trip()];
    tripsMock.loading = false;
  });

  test("zobrazí zemi, délku cesty, poznámku a fotky", () => {
    renderAt('/trips/5');
    expect(screen.getByRole('heading', { name: 'Francie' })).toBeInTheDocument();
    expect(screen.getByText('7 dní')).toBeInTheDocument();
    expect(screen.getByText('2 fotky')).toBeInTheDocument();
    expect(screen.getByText('Paříž a Versailles.')).toBeInTheDocument();
    expect(screen.getByAltText('Eiffelova věž')).toBeInTheDocument();
    expect(screen.getAllByRole('img', { name: 'Fotka z cesty' })).toHaveLength(1);
  });

  test("bez poznámky a fotek zobrazí výzvu k jejich doplnění", () => {
    tripsMock.trips = [trip({ note: null, photos: [] })];
    renderAt('/trips/5');
    expect(screen.getByText(/Zatím bez poznámek/)).toBeInTheDocument();
    expect(screen.getByText('Zatím žádné fotky.')).toBeInTheDocument();
  });

  test("u neexistující cesty zobrazí hlášku", () => {
    renderAt('/trips/999');
    expect(screen.getByText('Cesta nebyla nalezena')).toBeInTheDocument();
  });

  test("kliknutím na fotku otevře zvětšené zobrazení s popiskem", () => {
    renderAt('/trips/5');
    fireEvent.click(screen.getByAltText('Eiffelova věž'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Eiffelova věž')).toBeInTheDocument();
  });
});
