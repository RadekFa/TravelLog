import { render, screen, fireEvent } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, test, expect, vi, beforeEach } from "vitest";
import TripDetail from "../pages/TripDetail";
import { LanguageProvider } from "../context/LanguageContext";
import type { Trip } from "../context/TripContext";
import { ApiError } from "../services/socialApi";

const settingsMock = vi.hoisted(() => ({ language: 'cs' }));
const tripsMock = vi.hoisted(() => ({
  trips: [] as Trip[],
  loading: false,
  uploadPhotos: vi.fn(),
  updatePhotoCaption: vi.fn(),
  deletePhoto: vi.fn(),
  addEntry: vi.fn(),
  updateEntry: vi.fn(),
  deleteEntry: vi.fn(),
}));

vi.mock('../context/SettingsContext', () => ({
  useSettings: () => ({ settings: settingsMock })
}));
vi.mock('../context/TripContext', () => ({
  useTrips: () => tripsMock
}));
vi.mock('../services/reactionsApi', () => ({
  reactionsApi: { get: vi.fn(() => new Promise(() => {})) }, COMMENT_MAX_LENGTH: 500,
}));
vi.mock('../components/DiaryMap', () => ({
  default: ({ stops }: { stops: { name: string }[] }) => <div data-testid="diary-map">{stops.map((s) => s.name).join(', ')}</div>
}));
vi.mock('../context/AchievementToastContext', () => ({
  useAchievementToast: () => ({ showAchievement: vi.fn() })
}));
vi.mock('../context/FriendsContext', () => ({
  useFriends: () => ({ incomingRequests: 0, refreshIncoming: vi.fn() })
}));
// cizí cesta (detail jen pro čtení) se načítá přes socialApi
const socialMock = vi.hoisted(() => ({ trip: vi.fn(), tripOwner: vi.fn() }));
vi.mock('../services/socialApi', async (importOriginal) => ({
  ApiError: (await importOriginal<typeof import('../services/socialApi')>()).ApiError, socialApi: socialMock,
}));
vi.mock('../context/AlertToastContext', () => ({ useAlertToast: () => ({ showAlert: vi.fn() }) }));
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
    { id: 1, url: '/api/files/users/1/trips/5/a.jpg?expires=1&sig=x', caption: 'Eiffelova věž', createdAt: '2025-06-08T10:00:00', entryId: null },
    { id: 2, url: '/api/files/users/1/trips/5/b.jpg?expires=1&sig=y', caption: null, createdAt: '2025-06-08T10:01:00', entryId: null },
  ],
  entries: [],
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
    expect(screen.getByText('Zatím žádné fotky ani videa.')).toBeInTheDocument();
  });

  test("prázdný deník nabídne první zápisek a body za něj", () => {
    renderAt('/trips/5');
    expect(screen.getByRole('heading', { name: 'Deník cesty' })).toBeInTheDocument();
    expect(screen.getByText('Deník 0/7')).toBeInTheDocument();
    expect(screen.getByText(/Popiš ještě 7 dní/)).toBeInTheDocument();
    expect(screen.getByText(/Za každý zápisek dostaneš 10 XP/)).toBeInTheDocument();
  });

  test("deník ukáže zápisky po dnech, chybějící dny a pokrok", () => {
    tripsMock.trips = [trip({
      departureDate: '2025-06-03',
      photos: [{ id: 1, url: '/a.jpg', caption: 'Louvre', createdAt: '2025-06-08T10:00:00', entryId: 11 }],
      entries: [
        { id: 11, entryDate: '2025-06-01', title: 'Příjezd do Paříže', text: 'Večer u Eiffelovky.', mood: 'AMAZING',
          placeName: 'Paříž', latitude: 48.85, longitude: 2.35 },
        { id: 12, entryDate: '2025-06-03', title: null, text: 'Versailles', mood: null, placeName: null, latitude: null, longitude: null },
      ],
    })];
    renderAt('/trips/5');
    expect(screen.getByText('Deník 2/3')).toBeInTheDocument();
    expect(screen.getByRole('heading', { name: 'Příjezd do Paříže' })).toBeInTheDocument();
    expect(screen.getByText('Večer u Eiffelovky.')).toBeInTheDocument();
    expect(screen.getByText('2 zápisky')).toBeInTheDocument();
    expect(screen.getByText('1 město')).toBeInTheDocument();
    expect(screen.getByTestId('diary-map')).toHaveTextContent('Paříž');
    // body z deníku: 2 zápisky po 10 XP a 1 město za 20 XP
    expect(screen.getByText('+40 XP z deníku')).toBeInTheDocument();
    // druhý den chybí – lze ho doplnit
    expect(screen.getAllByText('Doplnit zápisek').length).toBeGreaterThan(0);
    // fotka zápisku se otevře ve zvětšeném zobrazení
    fireEvent.click(screen.getAllByAltText('Louvre')[0]);
    expect(screen.getByRole('dialog')).toBeInTheDocument();
  });

  test("u neexistující nebo nepřístupné cesty zobrazí hlášku", async () => {
    socialMock.trip.mockRejectedValue(new ApiError('HTTP 404', 404));
    socialMock.tripOwner.mockRejectedValue(new Error('HTTP 404'));
    renderAt('/trips/999');
    expect(await screen.findByText('Cesta nebyla nalezena')).toBeInTheDocument();
    expect(socialMock.trip).toHaveBeenCalledWith('token', 999);
  });

  test("výpadek sítě neukáže zámek, ale chybu s možností zkusit to znovu", async () => {
    socialMock.tripOwner.mockClear();
    socialMock.trip.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    socialMock.trip.mockResolvedValueOnce({
      owner: { id: 4, username: 'hans3', fullName: null, avatarUrl: null, relation: 'FRIEND' as const, followsMe: 'NONE' as const },
      trip: trip({ id: 171 }),
    });
    renderAt('/trips/171');
    expect(await screen.findByRole('alert')).toHaveTextContent('Data se nepodařilo načíst');
    expect(socialMock.tripOwner).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole('button', { name: 'Zkusit znovu' }));
    expect(await screen.findByRole('link', { name: /hans3/ })).toBeInTheDocument();
  });

  test("cizí cestu, kterou nesmí vidět, ukáže zamčenou s výzvou ke sledování autora", async () => {
    socialMock.trip.mockRejectedValue(new ApiError('HTTP 403', 403));
    socialMock.tripOwner.mockResolvedValue({ id: 4, username: 'ina', fullName: null, avatarUrl: null, relation: 'NONE', followsMe: 'NONE' as const });
    renderAt('/trips/170');
    expect(await screen.findByText('Tuhle cestu zatím nevidíš')).toBeInTheDocument();
    expect(screen.getByText('@ina má soukromý účet. Požádej o sledování – až žádost schválí, cestu uvidíš.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /^Sledovat$/ })).toBeInTheDocument();
  });

  test("cizí cestu z Aktivity ukáže jen pro čtení s autorem", async () => {
    const owner = { id: 4, username: 'hans3', fullName: null, avatarUrl: null, relation: 'FRIEND' as const, followsMe: 'NONE' as const };
    socialMock.trip.mockResolvedValue({
      owner,
      trip: trip({ id: 168, entries: [{ id: 7, entryDate: '2025-06-02', title: 'Louvre', text: 'Mona Lisa', mood: 'HAPPY', placeName: null, latitude: null, longitude: null }] }),
    });
    renderAt('/trips/168');
    expect(await screen.findByRole('link', { name: /hans3/ })).toHaveAttribute('href', '/users/4');
    expect(screen.getByRole('heading', { name: 'Francie' })).toBeInTheDocument();
    expect(screen.getByText('Mona Lisa')).toBeInTheDocument();
    // bez úprav, nahrávání, rozpočtu a přidávání zápisků
    expect(screen.queryByText('Upravit cestu')).toBeNull();
    expect(document.querySelector('.photo-dropzone')).toBeNull();
    expect(document.querySelector('.trip-budget')).toBeNull();
    expect(screen.queryByRole('button', { name: /Nový zápisek/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Upravit zápisek' })).toBeNull();
  });

  test("kliknutím na fotku otevře zvětšené zobrazení s popiskem", () => {
    renderAt('/trips/5');
    fireEvent.click(screen.getByAltText('Eiffelova věž'));
    expect(screen.getByRole('dialog')).toBeInTheDocument();
    expect(screen.getByText('1 / 2')).toBeInTheDocument();
    expect(screen.getByDisplayValue('Eiffelova věž')).toBeInTheDocument();
  });
});
