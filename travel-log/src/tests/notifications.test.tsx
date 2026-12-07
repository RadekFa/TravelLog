import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import NotificationBell from "../components/NotificationBell";
import type { Person } from "../services/socialApi";

const person = (id: number, username: string): Person =>
  ({ id, username, fullName: null, avatarUrl: null, relation: "FRIEND", followsMe: 'NONE' as const });

const api = vi.hoisted(() => ({ get: vi.fn(), markSeen: vi.fn() }));
vi.mock("../services/notificationsApi", () => ({ notificationsApi: api }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token" }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs" } }) }));

const overview = (unread: number) => ({
  unread,
  items: [
    { type: "COMMENT_REPLY", actor: person(2, "ema"), date: "2026-11-30T10:00:00", tripId: 7, countryCode: "is",
      text: "Taky tam chci!", followsMe: 'NONE' as const, unread: true },
    { type: "FOLLOW_REQUEST", actor: person(3, "ota"), date: "2026-11-29T10:00:00", tripId: null, countryCode: null,
      text: null, requestId: null, unread: unread > 1 },
    { type: "TRIP_LIKE", actor: person(4, "iva"), date: "2026-11-01T10:00:00", tripId: 7, countryCode: "is",
      text: null, followsMe: 'NONE' as const, unread: false },
  ],
});

const renderBell = () => render(<LanguageProvider><MemoryRouter><NotificationBell /></MemoryRouter></LanguageProvider>);

describe("Upozornění (zvoneček)", () => {
  beforeEach(() => vi.clearAllMocks());

  test("ukáže počet nepřečtených v kroužku, po otevření všechna upozornění a označí je jako přečtená", async () => {
    api.get.mockResolvedValue(overview(2));
    api.markSeen.mockResolvedValue(undefined);
    renderBell();
    const bell = await screen.findByRole("button", { name: "Upozornění, nepřečtená: 2" });
    expect(bell).toHaveTextContent("2");

    fireEvent.click(bell);
    const panel = await screen.findByRole("dialog", { name: "Upozornění" });
    expect(panel).toHaveTextContent("ema ti odpověděl(a) na komentář u cesty: Island");
    expect(panel).toHaveTextContent("„Taky tam chci!“");
    expect(panel).toHaveTextContent("ota žádá o sledování tvého účtu");
    expect(panel).toHaveTextContent("iva se líbí tvoje cesta: Island");
    // odkazy vedou na cestu a na žádosti o přátelství
    const links = panel.querySelectorAll("a");
    expect(links[0]).toHaveAttribute("href", "/trips/7");
    expect(links[1]).toHaveAttribute("href", "/friends?tab=people&list=requests");
    // nové zůstanou zvýrazněné, počet na zvonečku zmizí
    expect(panel.querySelectorAll("li.unread")).toHaveLength(2);
    await waitFor(() => expect(api.markSeen).toHaveBeenCalledWith("token"));
    expect(screen.getByRole("button", { name: "Upozornění" })).not.toHaveTextContent("2");
  });

  test("bez nepřečtených kroužek nezobrazí a nic neoznačuje; nad 9 ukáže 9+", async () => {
    api.get.mockResolvedValue({ unread: 0, items: [] });
    const { unmount } = renderBell();
    fireEvent.click(await screen.findByRole("button", { name: "Upozornění" }));
    expect(await screen.findByText(/Zatím tu nic není/)).toBeInTheDocument();
    expect(api.markSeen).not.toHaveBeenCalled();
    unmount();

    api.get.mockResolvedValue({ unread: 14, items: [] });
    renderBell();
    expect(await screen.findByText("9+")).toBeInTheDocument();
  });

  test("filtr Lidé a Reakce ukáže jen upozornění daného druhu", async () => {
    api.get.mockResolvedValue(overview(0));
    renderBell();
    fireEvent.click(await screen.findByRole("button", { name: "Upozornění" }));
    const panel = await screen.findByRole("dialog", { name: "Upozornění" });
    expect(panel.querySelectorAll("li")).toHaveLength(3);

    fireEvent.click(screen.getByRole("button", { name: "Lidé" }));
    expect(screen.getByRole("button", { name: "Lidé" })).toHaveAttribute("aria-pressed", "true");
    expect(panel).toHaveTextContent("ota žádá o sledování");
    expect(panel.querySelectorAll("li")).toHaveLength(1);

    fireEvent.click(screen.getByRole("button", { name: "Reakce" }));
    expect(panel.querySelectorAll("li")).toHaveLength(2);
    expect(panel).not.toHaveTextContent("ota žádá o sledování");
  });
});
