import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import TripCompanions from "../components/TripCompanions";
import TaggedTrips from "../components/TaggedTrips";
import FeedPost from "../components/FeedPost";
import type { Trip } from "../context/TripContext";
import type { FeedItem, Person } from "../services/socialApi";

const person = (id: number, username: string, fullName: string | null = null): Person =>
  ({ id, username, fullName, avatarUrl: null, relation: "FRIEND", followsMe: 'NONE' as const });

const trip = (overrides: Partial<Trip> = {}): Trip => ({
  id: 7, country: { isoCode: "no", continent: "EU" }, arrivalDate: "2025-07-01", departureDate: "2025-07-08",
  note: "Fjordy", transportMode: null, photos: [], entries: [], companions: [], ...overrides,
});

const companions = vi.hoisted(() => ({ set: vi.fn(), leave: vi.fn(), tagged: vi.fn() }));
const social = vi.hoisted(() => ({ friends: vi.fn(), block: vi.fn() }));
const alert = vi.hoisted(() => ({ showAlert: vi.fn() }));
vi.mock("../services/companionsApi", () => ({ companionsApi: companions, MAX_COMPANIONS: 10 }));
vi.mock("../services/socialApi", () => ({ socialApi: social }));
vi.mock("../services/reactionsApi", () => ({ reactionsApi: {}, COMMENT_MAX_LENGTH: 500 }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token", user: { id: 2, username: "max" } }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs" } }) }));
vi.mock("../context/AlertToastContext", () => ({ useAlertToast: () => alert }));
vi.mock("../context/AchievementToastContext", () => ({ useAchievementToast: () => ({ showAchievement: vi.fn() }) }));

const ui = (node: React.ReactNode) => render(<LanguageProvider><MemoryRouter>{node}</MemoryRouter></LanguageProvider>);

describe("Spolucestující", () => {
  beforeEach(() => vi.clearAllMocks());

  test("autor vybere přátele ze seznamu a uloží je", async () => {
    social.friends.mockResolvedValue([person(2, "max", "Max Novák"), person(3, "ivo")]);
    companions.set.mockResolvedValue([{ id: 3, username: "ivo" }]);
    const onChanged = vi.fn();
    ui(<TripCompanions trip={trip()} readOnly={false} onChanged={onChanged} />);
    expect(screen.getByText("S kým jsi jel(a)? Označ přátele, cesta se jim ukáže na profilu.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: /Označit přátele/ }));
    fireEvent.click(await screen.findByRole("checkbox", { name: /ivo/ }));
    fireEvent.click(screen.getByRole("button", { name: "Uložit" }));
    await waitFor(() => expect(companions.set).toHaveBeenCalledWith("token", 7, [3]));
    expect(await screen.findByRole("link", { name: /@ivo/ })).toHaveAttribute("href", "/users/3");
    expect(screen.getByText("1 spolucestující")).toBeInTheDocument();
    expect(onChanged).toHaveBeenCalled();
  });

  test("označený přítel se z cizí cesty odebere; cizí cesta bez spolucestujících kartu nemá", async () => {
    companions.leave.mockResolvedValue(undefined);
    const { unmount } = ui(<TripCompanions trip={trip({ companions: [{ id: 2, username: "max" }, { id: 3, username: "ivo" }] })} readOnly />);
    fireEvent.click(screen.getByRole("button", { name: /Odebrat mě z cesty/ }));
    // odebrání se nejdřív potvrzuje v bublině
    expect(companions.leave).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Odebrat" }));
    await waitFor(() => expect(companions.leave).toHaveBeenCalledWith("token", 7));
    expect(screen.queryByRole("link", { name: /@max/ })).toBeNull();
    expect(screen.getByRole("link", { name: /@ivo/ })).toBeInTheDocument();
    unmount();
    const { container } = ui(<TripCompanions trip={trip()} readOnly />);
    expect(container.querySelector(".trip-companions")).toBeNull();
  });

  test("příspěvek v Aktivitě ukáže, s kým autor jel", () => {
    const item = {
      type: "TRIP", user: person(1, "lea"), date: "2026-11-20T10:00:00", tripId: 7, countryCode: "no", achievementCode: null,
      likes: 0, comments: 0, likedByMe: false, likers: [], latestComments: [],
      trip: trip({ companions: [{ id: 2, username: "max" }, { id: 3, username: "ivo" }, { id: 4, username: "eva" }] }),
    } as unknown as FeedItem;
    const { container } = ui(<FeedPost item={item} />);
    expect(container.querySelector(".tp-companions")).toHaveTextContent("s @max, @ivo a @eva");
    expect(screen.getByRole("link", { name: "@eva" })).toHaveAttribute("href", "/users/4");
  });

  test("na profilu ukáže cesty, na kterých mě přátelé označili", async () => {
    companions.tagged.mockResolvedValue([{ owner: person(1, "lea"), trip: trip() }]);
    ui(<TaggedTrips />);
    expect(await screen.findByRole("heading", { name: "Cesty s přáteli" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /cesta @lea/ })).toHaveAttribute("href", "/users/1");
  });
});
