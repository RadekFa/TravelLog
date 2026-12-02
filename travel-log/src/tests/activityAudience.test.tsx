import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import FriendsPage from "../pages/FriendsPage";
import Preferences from "../components/Preferences";
import { effectiveAudience } from "../utils/activityAudience";

const friend = { id: 2, username: "pavla", fullName: null, avatarUrl: null, relation: "FRIEND", followsMe: 'NONE' as const };
const stranger = { id: 3, username: "cestovatel", fullName: null, avatarUrl: null, relation: "NONE", followsMe: 'NONE' as const };
const trip = (user: typeof friend, countryCode: string, tripId: number) => ({
  type: "TRIP", user, date: "2026-11-20T10:00:00", tripId, countryCode, achievementCode: null,
  likes: 0, comments: 0, likedByMe: false, likers: [], latestComments: [],
  trip: {
    id: tripId, country: { isoCode: countryCode, continent: "EU" }, arrivalDate: "2026-11-01", departureDate: "2026-11-05",
    note: null, transportMode: null, photos: [], entries: [],
  },
});

const socialMock = vi.hoisted(() => ({ feed: vi.fn() }));
const settingsState = vi.hoisted(() => ({
  settings: { language: "cs", profileVisibility: "FOLLOWERS", activityAudience: "EVERYONE" },
  updateSettings: vi.fn(),
}));
vi.mock("../services/socialApi", () => ({ socialApi: socialMock }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => settingsState }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token", user: { username: "tom" } }) }));
vi.mock("../context/FriendsContext", () => ({ useFriends: () => ({ incomingRequests: 0 }) }));
vi.mock("../context/AlertToastContext", () => ({ useAlertToast: () => ({ showAlert: vi.fn() }) }));
vi.mock("../context/AchievementToastContext", () => ({ useAchievementToast: () => ({ showAchievement: vi.fn() }) }));

const renderUi = (ui: React.ReactNode) => render(<LanguageProvider><MemoryRouter>{ui}</MemoryRouter></LanguageProvider>);

describe("Aktivita – přátelé nebo všichni", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    localStorage.clear();
    settingsState.settings.profileVisibility = "FOLLOWERS";
    socialMock.feed.mockImplementation(async (_token: string, scope: string) =>
      scope === "ALL" ? [trip(stranger, "pt", 11), trip(friend, "it", 10)] : [trip(friend, "it", 10)]);
  });

  test("přepnutí na Vše načte i veřejnou aktivitu cizích cestovatelů a volbu si zapamatuje", async () => {
    renderUi(<FriendsPage />);
    expect((await screen.findAllByText("pavla")).length).toBeGreaterThan(0);
    expect(socialMock.feed).toHaveBeenLastCalledWith("token", "FOLLOWING");
    expect(screen.queryByText("cestovatel")).toBeNull();
    // bez veřejného profilu se uložené „všem“ neuplatní
    expect(screen.getByText("Tvoji aktivitu vidí sledující.")).toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: /Vše/ }));
    expect((await screen.findAllByText("cestovatel")).length).toBeGreaterThan(0);
    expect(socialMock.feed).toHaveBeenLastCalledWith("token", "ALL");
    expect(screen.getByRole("button", { name: /Vše/ })).toHaveAttribute("aria-pressed", "true");
    // jen příspěvek cizího cestovatele je označený jako veřejný
    expect(screen.getAllByText("veřejné")).toHaveLength(1);
    expect(localStorage.getItem("travellog.feedScope")).toBe("ALL");
  });
});

describe("Nastavení – komu se zobrazí moje aktivita", () => {
  beforeEach(() => vi.clearAllMocks());

  test("se všemi jde sdílet jen s veřejným profilem", async () => {
    settingsState.settings.profileVisibility = "FOLLOWERS";
    const { unmount } = renderUi(<Preferences />);
    const select = screen.getByLabelText("Komu se zobrazí moje aktivita") as HTMLSelectElement;
    expect(select.value).toBe("FOLLOWERS");
    expect(screen.getByRole("option", { name: "Všem" })).toBeDisabled();
    expect(screen.getByText("Sdílet se všemi jde jen s veřejným účtem.")).toBeInTheDocument();
    unmount();

    settingsState.settings.profileVisibility = "PUBLIC";
    renderUi(<Preferences />);
    const publicSelect = screen.getByLabelText("Komu se zobrazí moje aktivita") as HTMLSelectElement;
    expect(publicSelect.value).toBe("EVERYONE");
    fireEvent.change(publicSelect, { target: { value: "FOLLOWERS" } });
    await waitFor(() => expect(settingsState.updateSettings).toHaveBeenCalledWith({ activityAudience: "FOLLOWERS" }));
  });

  test("jen mně jde zvolit vždy; se soukromým profilem je to jediná možnost", () => {
    settingsState.settings.profileVisibility = "PRIVATE";
    renderUi(<Preferences />);
    const select = screen.getByLabelText("Komu se zobrazí moje aktivita") as HTMLSelectElement;
    expect(select.value).toBe("ONLY_ME");
    expect(screen.getByRole("option", { name: "Jen mně" })).toBeEnabled();
    expect(screen.getByRole("option", { name: "Sledujícím" })).toBeDisabled();
    expect(screen.getByRole("option", { name: "Všem" })).toBeDisabled();
    expect(screen.getByText("Se soukromým profilem vidíš svou aktivitu jen ty.")).toBeInTheDocument();
  });

  test("efektivní sdílení odpovídá pravidlům backendu", () => {
    expect(effectiveAudience("PUBLIC", "EVERYONE")).toBe("EVERYONE");
    expect(effectiveAudience("FOLLOWERS", "EVERYONE")).toBe("FOLLOWERS");
    expect(effectiveAudience("PUBLIC", "ONLY_ME")).toBe("ONLY_ME");
    expect(effectiveAudience("PRIVATE", "FOLLOWERS")).toBe("ONLY_ME");
  });
});
