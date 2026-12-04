import { render, screen, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import FeedAside from "../components/FeedAside";
import type { LeaderboardEntry } from "../services/gamificationApi";

const social = vi.hoisted(() => ({ followCounts: vi.fn() }));
const gamification = vi.hoisted(() => ({ leaderboard: vi.fn() }));
const friends = vi.hoisted(() => ({ incomingRequests: 0 }));
vi.mock("../services/socialApi", () => ({ socialApi: social }));
vi.mock("../services/gamificationApi", () => ({ gamificationApi: gamification }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "t", user: { username: "emma2", fullName: "Emma Johnson" } }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs", profilePictureUrl: null } }) }));
vi.mock("../context/FriendsContext", () => ({ useFriends: () => friends }));

const entry = (id: number, xp: number, me = false): LeaderboardEntry => ({
  person: { id, username: `user${id}`, fullName: null, avatarUrl: null, relation: "FRIEND", followsMe: "NONE" },
  me, xp, level: 3, rank: "TOURIST", countries: 4, continents: 1,
});

const renderAside = () => render(<LanguageProvider><MemoryRouter><FeedAside /></MemoryRouter></LanguageProvider>);

describe("Přehled vedle Aktivity na počítači", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    social.followCounts.mockResolvedValue({ followers: 12, following: 5, friends: 3 });
  });

  test("ukáže vlastní účet s počty a první místa žebříčku; když v nich nejsem, přidá můj řádek", async () => {
    gamification.leaderboard.mockResolvedValue([1, 2, 3, 4, 5, 6].map((id) => entry(id, 1000 - id * 10)).concat(entry(9, 100, true)));
    renderAside();
    expect(screen.getByRole("link", { name: /Emma Johnson/ })).toHaveAttribute("href", "/profile");
    expect(await screen.findByRole("link", { name: /12\s*sledujících/ })).toHaveAttribute("href", "/friends?tab=people&list=followers");
    const board = await screen.findByRole("list");
    const rows = within(board).getAllByRole("listitem");
    // pět prvních a za nimi já na 7. místě
    expect(rows).toHaveLength(6);
    expect(rows[5]).toHaveClass("me");
    expect(rows[5]).toHaveTextContent("7");
    expect(rows[5]).toHaveTextContent("Ty");
    expect(screen.queryByText("Žádosti o sledování")).not.toBeInTheDocument();
  });

  test("čekající žádosti mají vlastní kartu s odkazem; bez přátel se žebříček neukáže", async () => {
    friends.incomingRequests = 2;
    gamification.leaderboard.mockResolvedValue([entry(9, 100, true)]);
    renderAside();
    const requests = await screen.findByRole("link", { name: /Žádosti o sledování/ });
    expect(requests).toHaveAttribute("href", "/friends?tab=people&list=requests");
    expect(requests).toHaveTextContent("2 čekají na tvoje schválení");
    expect(await screen.findByRole("link", { name: /3\s*Přátelé/ })).toBeInTheDocument();
    expect(screen.queryByRole("list")).not.toBeInTheDocument();
  });
});
