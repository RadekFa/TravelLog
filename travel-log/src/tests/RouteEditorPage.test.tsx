import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { describe, test, expect, vi, beforeEach } from "vitest";
import RouteEditorPage from "../pages/RouteEditorPage";
import { LanguageProvider } from "../context/LanguageContext";
import { AlertToastProvider } from "../context/AlertToastContext";
import type { PlannedRoute } from "../services/routesApi";

const apiMock = vi.hoisted(() => ({ get: vi.fn(), create: vi.fn(), update: vi.fn(), remove: vi.fn(), complete: vi.fn() }));

vi.mock('../services/routesApi', () => ({ routesApi: apiMock }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/TripContext', () => ({ useTrips: () => ({ reload: vi.fn() }) }));
vi.mock('../context/FriendsContext', () => ({ useFriends: () => ({ incomingRequests: 0 }) }));
vi.mock('../context/AchievementToastContext', () => ({ useAchievementToast: () => ({ showAchievement: vi.fn() }) }));
// mapa načítá GeoJSON ze serveru, v testu ji nahradíme výpisem zastávek
vi.mock('../components/RouteMap', () => ({
  default: ({ countryCodes }: { countryCodes: string[] }) => <div data-testid="route-map">{countryCodes.join('>')}</div>
}));

const stop = (position: number, isoCode: string, arrivalDate: string | null, departureDate: string | null) => ({
  id: position + 1, position, country: { isoCode, continent: 'EU' }, arrivalDate, departureDate,
});

const route = (overrides: Partial<PlannedRoute> = {}): PlannedRoute => ({
  id: 5, name: 'Balkán', plannedStart: null, plannedEnd: null, note: null,
  createdAt: '2026-11-01T10:00:00', completedAt: null,
  stops: [stop(0, 'hr', '2026-08-01', '2026-08-05'), stop(1, 'ba', '2026-08-05', '2026-08-09')],
  trips: [],
  ...overrides,
});

const renderAt = (path: string) =>
  render(
    <LanguageProvider>
      <AlertToastProvider>
        <MemoryRouter initialEntries={[path]}>
          <Routes>
            <Route path="/routes/new" element={<RouteEditorPage />} />
            <Route path="/routes/:id" element={<RouteEditorPage />} />
          </Routes>
        </MemoryRouter>
      </AlertToastProvider>
    </LanguageProvider>
  );

describe("Editor plánované trasy", () => {
  beforeEach(() => vi.clearAllMocks());

  test("zobrazí zastávky v pořadí trasy a mapu", async () => {
    apiMock.get.mockResolvedValue(route());
    renderAt('/routes/5');

    expect(await screen.findByDisplayValue('Balkán')).toBeInTheDocument();
    const stops = screen.getAllByRole('listitem').filter((li) => li.classList.contains('route-stop'));
    expect(stops.map((li) => within(li).getByText(/Chorvatsko|Bosna a Hercegovina/).textContent))
      .toEqual(['Chorvatsko', 'Bosna a Hercegovina']);
    expect(screen.getByTestId('route-map')).toHaveTextContent('hr>ba');
  });

  test("posunutí zastávky změní pořadí na mapě a vyžaduje uložení před dokončením", async () => {
    apiMock.get.mockResolvedValue(route());
    renderAt('/routes/5');
    await screen.findByDisplayValue('Balkán');

    expect(screen.getByRole('button', { name: /Označit jako procestovanou/ })).toBeEnabled();
    fireEvent.click(screen.getAllByRole('button', { name: 'Posunout níž' })[0]);

    expect(screen.getByTestId('route-map')).toHaveTextContent('ba>hr');
    expect(screen.getByText('Nejdřív ulož změny.')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Označit jako procestovanou/ })).toBeDisabled();
  });

  test("trasu bez termínů zastávek nelze zaznamenat jako cesty", async () => {
    apiMock.get.mockResolvedValue(route({ stops: [stop(0, 'jp', null, null)] }));
    renderAt('/routes/5');

    expect(await screen.findByText(/musí mít každá zastávka termín/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Označit jako procestovanou/ })).toBeDisabled();
  });

  test("budoucí trasu jde naplánovat jako cesty s odpočtem", async () => {
    apiMock.get.mockResolvedValue(route({ stops: [stop(0, 'hr', '2099-07-01', '2099-07-06')] }));
    renderAt('/routes/5');

    expect(await screen.findByText(/přidají jako naplánované cesty s odpočtem/)).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /Naplánovat cesty/ })).toBeEnabled();
  });

  test("naplánovaná trasa ukáže své cesty s odpočtem a odkazem na detail", async () => {
    apiMock.get.mockResolvedValue(route({
      completedAt: '2026-11-20T18:00:00',
      stops: [stop(0, 'hr', '2099-07-01', '2099-07-06')],
      trips: [{ id: 42, countryCode: 'hr', arrivalDate: '2099-07-01', departureDate: '2099-07-06' }],
    }));
    renderAt('/routes/5');

    expect(await screen.findByText(/cesty čekají na odjezd/)).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Chorvatsko/ })).toHaveAttribute('href', '/trips/42');
    expect(screen.getByText(/^za \d+ dní$/)).toBeInTheDocument();
  });

  test("procestovaná trasa ukáže datum zaznamenání místo tlačítka", async () => {
    apiMock.get.mockResolvedValue(route({ completedAt: '2026-11-20T18:00:00' }));
    renderAt('/routes/5');

    expect(await screen.findByText(/Procestováno/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /Označit jako procestovanou/ })).toBeNull();
  });

  test("nová trasa jde uložit až s názvem a alespoň jednou zastávkou", async () => {
    apiMock.create.mockResolvedValue(route({ id: 9, name: 'Itálie', stops: [stop(0, 'it', null, null)] }));
    renderAt('/routes/new');

    const save = screen.getByRole('button', { name: 'Uložit trasu' });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByPlaceholderText('např. Balkán 2027'), { target: { value: 'Itálie' } });
    expect(save).toBeDisabled();

    fireEvent.change(screen.getByLabelText('Přidej na trasu zemi…'), { target: { value: 'itál' } });
    fireEvent.mouseDown(await screen.findByRole('option', { name: /Itálie/ }));
    expect(screen.getByTestId('route-map')).toHaveTextContent('it');

    fireEvent.click(save);
    await waitFor(() => expect(apiMock.create).toHaveBeenCalledWith('token', expect.objectContaining({
      name: 'Itálie',
      stops: [{ countryCode: 'it', arrivalDate: null, departureDate: null }],
    })));
  });
});
