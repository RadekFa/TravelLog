import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import RewardsPage from "../pages/RewardsPage";
import RewardsCard from "../components/RewardsCard";
import CommentThread from "../components/CommentThread";
import type { RewardsOverview } from "../services/rewardsApi";

const api = vi.hoisted(() => ({ overview: vi.fn(), checkin: vi.fn(), spin: vi.fn(), claimQuest: vi.fn(), claimBonus: vi.fn(), buy: vi.fn() }));
const alert = vi.hoisted(() => ({ showAlert: vi.fn() }));
vi.mock("../services/rewardsApi", () => ({ rewardsApi: api, notifyRewardsChanged: vi.fn(), REWARDS_CHANGED: "x" }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token", user: { role: "ROLE_USER" } }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs" } }) }));
vi.mock("../context/AlertToastContext", () => ({ useAlertToast: () => alert }));
vi.mock("../context/FriendsContext", () => ({ useFriends: () => ({ incomingRequests: 0 }) }));

const overview = (overrides: Partial<RewardsOverview> = {}): RewardsOverview => ({
  balance: 120,
  checkin: { claimedToday: false, streak: 2, day: 3, rewards: [10, 15, 20, 25, 30, 40, 60] },
  wheel: { spinsLeft: 1, segments: [5, 10, 15, 20, 30, 50, 100, 0] },
  quests: [
    { code: "quiz", target: 1, progress: 1, completed: true, claimed: false, reward: 20 },
    { code: "diary", target: 1, progress: 0, completed: false, claimed: false, reward: 20 },
    { code: "like_trip", target: 1, progress: 1, completed: true, claimed: true, reward: 20 },
  ],
  questBonus: { reward: 30, available: false, claimed: false },
  shop: [{ code: "extra_spin", cost: 60, kind: "SPIN" }, { code: "flight_10", cost: 550, kind: "VOUCHER" }],
  purchases: [{ id: 1, code: "flight_5", voucherCode: "TL-ABCD2345", createdAt: "2026-11-30T10:00:00", validUntil: "2027-02-28" }],
  claimable: true,
  ...overrides,
});

const renderPage = () => render(<LanguageProvider><MemoryRouter><RewardsPage /></MemoryRouter></LanguageProvider>);

describe("Odměny", () => {
  beforeEach(() => vi.clearAllMocks());

  test("ukáže stav mílí, sérii, denní odměnu, úkoly, obchod a kupony", async () => {
    api.overview.mockResolvedValue(overview());
    renderPage();
    expect(await screen.findByText("Série 2 dny")).toBeInTheDocument();
    expect(screen.getByText("120")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Vyzvednout 20 mil" })).toBeEnabled();
    // splněný úkol jde vyzvednout, nesplněný vede do aplikace, vyzvednutý je hotový
    expect(screen.getByRole("button", { name: "Vyzvednout +20" })).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Splnit" })).toHaveAttribute("href", "/profile");
    expect(screen.getAllByText("Vyzvednuto").length).toBeGreaterThan(0);
    // na drahou odměnu míle nestačí
    expect(screen.getByRole("button", { name: "Chybí 430 mil" })).toBeDisabled();
    expect(screen.getByText("TL-ABCD2345")).toBeInTheDocument();
    expect(screen.getByText(/Kupony jsou ukázkové/)).toBeInTheDocument();
  });

  test("vyzvednutí denní odměny a úkolu, nákup po potvrzení", async () => {
    api.overview.mockResolvedValue(overview());
    api.checkin.mockResolvedValue(overview({ balance: 140, checkin: { claimedToday: true, streak: 3, day: 3, rewards: [10, 15, 20, 25, 30, 40, 60] } }));
    api.claimQuest.mockResolvedValue(overview({ balance: 160 }));
    api.buy.mockResolvedValue(overview({ balance: 100 }));
    renderPage();
    fireEvent.click(await screen.findByRole("button", { name: "Vyzvednout 20 mil" }));
    expect(await screen.findByRole("button", { name: "Dnes vyzvednuto – zítra zase" })).toBeDisabled();
    expect(alert.showAlert).toHaveBeenCalledWith("Připsáno 20 mil!", "success");

    fireEvent.click(screen.getByRole("button", { name: "Vyzvednout +20" }));
    await waitFor(() => expect(api.claimQuest).toHaveBeenCalledWith("token", "quiz"));

    fireEvent.click(screen.getByRole("button", { name: "Koupit" }));
    expect(screen.getByText("Koupit „Extra točení kolem“ za 60 mil?")).toBeInTheDocument();
    fireEvent.click(screen.getAllByRole("button", { name: "Koupit" }).at(-1)!);
    await waitFor(() => expect(api.buy).toHaveBeenCalledWith("token", "extra_spin"));
  });

  test("po vyčerpání točení kolo zatočit nejde", async () => {
    api.overview.mockResolvedValue(overview({ wheel: { spinsLeft: 0, segments: [5, 10, 15, 20, 30, 50, 100, 0] } }));
    renderPage();
    expect(await screen.findByRole("button", { name: "Další točení zítra" })).toBeDisabled();
  });
});

describe("Zmínka v odpovědi", () => {
  test("@jméno vede na profil toho, komu odpověď míří", () => {
    const person = (id: number, username: string) => ({ id, username, fullName: null, avatarUrl: null, relation: "FRIEND" as const, followsMe: 'NONE' as const });
    render(
      <LanguageProvider>
        <MemoryRouter>
          <CommentThread
            comments={[
              { id: 1, author: person(2, "ema"), text: "Krása", createdAt: "2026-11-30T10:00:00" },
              { id: 2, author: person(3, "ota"), text: "Je to super!", createdAt: "2026-11-30T11:00:00", parentId: 1, replyTo: "carlos5", replyToId: 6 },
            ]}
            busy={false} onLike={vi.fn()} onEdit={vi.fn(async () => true)} onDelete={vi.fn(async () => {})} onReply={vi.fn()}
          />
        </MemoryRouter>
      </LanguageProvider>
    );
    expect(screen.getByRole("link", { name: "@carlos5" })).toHaveAttribute("href", "/users/6");
  });
});

describe("Karta Dnešní odměny na hlavní stránce", () => {
  beforeEach(() => vi.clearAllMocks());
  const renderCard = () => render(<LanguageProvider><MemoryRouter><RewardsCard /></MemoryRouter></LanguageProvider>);

  test("ukáže míle a co je dnes k vyzvednutí, odkaz vede do Odměn", async () => {
    api.overview.mockResolvedValue(overview());
    renderCard();
    expect(await screen.findByText("Dnes máš co vyzvednout!")).toBeInTheDocument();
    expect(screen.getByText("Čeká 20 mil")).toBeInTheDocument();
    expect(screen.getByText("Zbývá 1 točení")).toBeInTheDocument();
    expect(screen.getByText("Splněno – vyzvedni")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Vyzvednout odměny/ })).toHaveAttribute("href", "/rewards");
  });

  test("když je vše vyzvednuté, přeje hezký den a nabídne jen otevření Odměn", async () => {
    api.overview.mockResolvedValue(overview({
      claimable: false,
      checkin: { claimedToday: true, streak: 3, day: 3, rewards: [10, 15, 20, 25, 30, 40, 60] },
      wheel: { spinsLeft: 0, segments: [5, 10, 15, 20, 30, 50, 100, 0] },
      quests: overview().quests.map((q) => ({ ...q, completed: true, claimed: true })),
    }));
    renderCard();
    expect(await screen.findByText("Pro dnešek máš vše vyzvednuto. Zítra zase!")).toBeInTheDocument();
    expect(screen.getByText("Vyzvednuto 3 z 3")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: /Otevřít odměny/ })).toBeInTheDocument();
  });

  test("bez dat (chyba serveru) se karta nezobrazí", async () => {
    api.overview.mockRejectedValue(new Error("HTTP 500"));
    const { container } = renderCard();
    await waitFor(() => expect(api.overview).toHaveBeenCalled());
    expect(container.querySelector(".rewards-card")).toBeNull();
  });
});
