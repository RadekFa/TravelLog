import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import RecapPage from "../pages/RecapPage";
import RecapBanner from "../components/RecapBanner";
import { RecapPost } from "../components/FeedExtras";
import { farthestFromHome, recapSlides, recapYearToOffer } from "../utils/recap";
import type { Recap } from "../services/recapApi";
import type { FeedItem } from "../services/socialApi";
import type { Trip } from "../context/TripContext";

const recap = (overrides: Partial<Recap> = {}): Recap => ({
  user: { id: 1, username: "ja", fullName: null, avatarUrl: null, relation: "NONE" } as unknown as Recap["user"],
  year: 2026, mine: true, trips: 3,
  countries: ["it", "jp", "kr"], newCountries: ["jp", "kr"], continents: ["EU", "AS"],
  daysAbroad: 21, daysInYear: 336, topMonth: 7, topMonthDays: 16,
  longestTrip: { id: 7, countryCode: "jp", arrivalDate: "2026-07-01", departureDate: "2026-07-14", days: 14, likes: 2 },
  mostLikedTrip: { id: 7, countryCode: "jp", arrivalDate: "2026-07-01", departureDate: "2026-07-14", days: 14, likes: 2 },
  firstTrip: null,
  photos: 4, videos: 1, entries: 3, topMood: "AMAZING", likes: 2, comments: 1,
  transport: { PLANE: 2, CAR: 1 }, photoUrls: ["/api/files/a.jpg"], availableYears: [2026, 2025],
  sharedAt: null, shareNote: null,
  ...overrides,
});

const api = vi.hoisted(() => ({ mine: vi.fn(), ofUser: vi.fn(), share: vi.fn(), unshare: vi.fn() }));
vi.mock("../services/recapApi", async (original) => ({ ...(await original<typeof import("../services/recapApi")>()), recapApi: api }));
vi.mock("../context/AlertToastContext", () => ({ useAlertToast: () => ({ showAlert: vi.fn() }) }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token", user: { id: 1, username: "ja" } }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs", homeCountry: "cz" } }) }));
vi.mock("../context/TripContext", () => ({
  useTrips: () => ({ trips: [
    { id: 1, country: { isoCode: "it", continent: "EU" }, arrivalDate: "2026-03-01", departureDate: "2026-03-04" },
    { id: 2, country: { isoCode: "fr", continent: "EU" }, arrivalDate: "2024-05-01", departureDate: "2024-05-05" },
  ] as unknown as Trip[] }),
}));
vi.mock("react-simple-maps", () => ({
  ComposableMap: ({ children }: { children: React.ReactNode }) => <svg>{children}</svg>,
  Geographies: () => null,
  Geography: () => null,
}));

const renderAt = (path: string) => render(
  <LanguageProvider>
    <MemoryRouter initialEntries={[path]}>
      <Routes>
        <Route path="/recap" element={<RecapPage />} />
        <Route path="/recap/:year" element={<RecapPage />} />
        <Route path="/users/:userId/recap/:year" element={<RecapPage />} />
        <Route path="/profile" element={<p>profil</p>} />
      </Routes>
    </MemoryRouter>
  </LanguageProvider>
);

describe("Rok v cestování – výpočty na klientovi", () => {
  test("obrazovky bez dat se přeskočí a rok bez cest nemá žádnou", () => {
    expect(recapSlides(recap())).toEqual(["intro", "countries", "days", "map", "longest", "memories", "social", "transport", "outro"]);
    expect(recapSlides(recap({ photos: 0, videos: 0, entries: 0, likes: 0, comments: 0, transport: {} })))
      .toEqual(["intro", "countries", "days", "map", "longest", "outro"]);
    expect(recapSlides(recap({ trips: 0 }))).toEqual([]);
  });

  test("nejvzdálenější stát od domova a kdy se shrnutí nabízí", () => {
    expect(farthestFromHome("cz", ["it", "jp", "cz"])?.iso).toBe("jp");
    expect(farthestFromHome(null, ["it"])).toBeNull();
    expect(recapYearToOffer(new Date(2026, 11, 2))).toBe(2026);
    expect(recapYearToOffer(new Date(2027, 0, 15))).toBe(2026);
    expect(recapYearToOffer(new Date(2026, 5, 1))).toBeNull();
  });
});

describe("Rok v cestování – příběh", () => {
  beforeEach(() => vi.clearAllMocks());

  test("projde obrazovky šipkami a na konci sdílí rok do Aktivity s popiskem", async () => {
    api.mine.mockResolvedValue(recap());
    api.share.mockResolvedValue(recap({ sharedAt: "2026-12-02T10:00:00", shareNote: "Rok s Asií" }));
    renderAt("/recap/2026");
    expect(await screen.findByText("Tvůj rok na cestách")).toBeInTheDocument();
    expect(screen.getByText("3 cesty, jedno shrnutí")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Další" }));
    expect(screen.getByText("2 z nich poprvé v životě")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("To je 6 % roku mimo domov.")).toBeInTheDocument();
    expect(screen.getByText("Nejcestovatelštější měsíc: červenec (16 dní)")).toBeInTheDocument();
    fireEvent.keyDown(window, { key: "ArrowRight" });
    fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("Japonsko")).toBeInTheDocument();
    expect(screen.getByText(/Nejdál od domova|A zároveň nejdál od domova/)).toBeInTheDocument();
    for (let i = 0; i < 4; i++) fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("Rok 2026 v kostce")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Další" })).toBeDisabled();
    // na kapitolu jde skočit i klepnutím na zastávku trasy
    fireEvent.click(screen.getByRole("button", { name: "Odlet" }));
    expect(screen.getByText("Tvůj rok na cestách")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Přílet" }));
    fireEvent.change(screen.getByLabelText("Popisek ke sdílení (nepovinný)"), { target: { value: "Rok s Asií" } });
    fireEvent.click(screen.getByRole("button", { name: /Sdílet do Aktivity/ }));
    expect(await screen.findByText("Sdíleno v Aktivitě – přátelé si ho můžou prohlédnout.")).toBeInTheDocument();
    expect(api.share).toHaveBeenCalledWith("token", 2026, "Rok s Asií");
    expect(screen.getByRole("button", { name: "Zrušit sdílení" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "2025" })).toHaveAttribute("href", "/recap/2025");
  });

  test("bez zvoleného roku a bez letošních cest přejde na poslední rok s cestami", async () => {
    api.mine.mockImplementation(async (_token: string, year: number) =>
      year === 2025 ? recap({ year: 2025 }) : recap({ year, trips: 0, countries: [], availableYears: [2025] }));
    renderAt("/recap");
    expect(await screen.findByText("Tvůj rok na cestách")).toBeInTheDocument();
    expect(api.mine).toHaveBeenLastCalledWith("token", 2025);
  });

  test("cizí nesdílené shrnutí ukáže hlášku a rok bez cest nabídne přidání cesty", async () => {
    const { RecapError } = await import("../services/recapApi");
    api.ofUser.mockRejectedValue(new RecapError(404));
    const { unmount } = renderAt("/users/5/recap/2026");
    expect(await screen.findByText("Tohle shrnutí roku není sdílené nebo ho nemůžeš vidět.")).toBeInTheDocument();
    unmount();
    api.mine.mockResolvedValue(recap({ year: 2024, trips: 0, countries: [], availableYears: [] }));
    renderAt("/recap/2024");
    expect(await screen.findByText("V roce 2024 zatím žádná cesta. Zapiš ji a shrnutí se samo spočítá.")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Přidat cestu" })).toHaveAttribute("href", "/map");
  });

  test("cizí sdílené shrnutí: bez sdílení, s popiskem autora a odkazem na profil", async () => {
    api.ofUser.mockResolvedValue(recap({ mine: false, availableYears: [], shareNote: "Rok s Asií",
      user: { id: 5, username: "ema", relation: "FRIENDS" } as unknown as Recap["user"] }));
    renderAt("/users/5/recap/2026");
    expect(await screen.findByText("Rok, který procestoval(a) @ema")).toBeInTheDocument();
    for (let i = 0; i < 8; i++) fireEvent.keyDown(window, { key: "ArrowRight" });
    expect(screen.getByText("„Rok s Asií“")).toBeInTheDocument();
    expect(screen.queryByLabelText("Popisek ke sdílení (nepovinný)")).toBeNull();
    expect(screen.getByRole("link", { name: /Profil @ema/ })).toHaveAttribute("href", "/users/5");
  });
});

describe("Rok v cestování – vstupy", () => {
  test("banner na hlavní stránce jen v prosinci a lednu a jen s cestami v daném roce", () => {
    const { unmount } = render(<LanguageProvider><MemoryRouter><RecapBanner today={new Date(2026, 11, 2)} /></MemoryRouter></LanguageProvider>);
    expect(screen.getByRole("link", { name: /Tvůj rok 2026 v cestování/ })).toHaveAttribute("href", "/recap/2026");
    unmount();
    const { container } = render(<LanguageProvider><MemoryRouter><RecapBanner today={new Date(2026, 5, 2)} /></MemoryRouter></LanguageProvider>);
    expect(container.querySelector(".recap-banner")).toBeNull();
  });

  test("příspěvek v Aktivitě ukáže čísla roku a vede na celé shrnutí", async () => {
    const item = {
      type: "RECAP", user: { id: 5, username: "ema" }, date: "2026-12-01T10:00:00", tripId: null, countryCode: null,
      achievementCode: null, note: "Rok s Asií",
      recap: { year: 2026, countries: 12, newCountries: 2, continents: 3, daysAbroad: 41, countryCodes: ["it", "jp", "kr", "fr", "de", "at", "pl", "sk", "hu", "si", "hr", "ch"] },
    } as unknown as FeedItem;
    render(<LanguageProvider><MemoryRouter><RecapPost item={item} /></MemoryRouter></LanguageProvider>);
    expect(screen.getByText(/sdílí svůj rok 2026 v cestování/)).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Prohlédnout/ })).toHaveAttribute("href", "/users/5/recap/2026");
    expect(screen.getByText("+2")).toBeInTheDocument();
    expect(screen.getByText("Rok s Asií")).toBeInTheDocument();
    await waitFor(() => expect(screen.getByText("států")).toBeInTheDocument());
  });
});
