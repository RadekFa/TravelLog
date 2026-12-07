import { act, fireEvent, render, screen, waitFor } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import ChatThread from "../components/chat/ChatThread";
import MessagesPage from "../pages/MessagesPage";
import type { ChatEvent, ChatMessage, Conversation } from "../services/messagesApi";
import type { Person } from "../services/socialApi";
import { dayLabel, groupByDay, lastSeenState, mergeMessages, previewText } from "../utils/chat";

const api = vi.hoisted(() => ({
  list: vi.fn(), get: vi.fn(), messages: vi.fn(), send: vi.fn(), markRead: vi.fn(), accept: vi.fn(), decline: vi.fn(),
}));
const socket = vi.hoisted(() => ({
  listeners: new Set<(event: unknown) => void>(),
  sendTyping: vi.fn(),
}));
vi.mock("../services/messagesApi", () => ({ messagesApi: api }));
vi.mock("../context/MessagesContext", () => ({
  useMessages: () => ({
    unread: { messages: 0, requests: 1 }, connected: true, sendTyping: socket.sendTyping, refreshUnread: () => {},
    subscribe: (listener: (event: unknown) => void) => { socket.listeners.add(listener); return () => socket.listeners.delete(listener); },
  }),
}));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "t", user: { id: 1, username: "emma2" } }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs", profilePictureUrl: null } }) }));
vi.mock("../context/TripContext", () => ({ useTrips: () => ({ trips: [] }) }));
const alerts = vi.hoisted(() => ({ showAlert: vi.fn() }));
vi.mock("../context/AlertToastContext", () => ({ useAlertToast: () => alerts }));
// jsdom neumí kreslit do plátna – příprava fotky vrátí přímo soubor
vi.mock("../utils/image", () => ({
  UnsupportedImageError: class extends Error {},
  prepareImageForUpload: (file: File) => Promise.resolve(file),
}));

const t = (key: string, params?: Record<string, string | number>) => `${key}${params ? JSON.stringify(params) : ""}`;

const person = (id: number, username: string): Person =>
  ({ id, username, fullName: null, avatarUrl: null, relation: "FRIEND", followsMe: "APPROVED" });

const message = (id: number, senderId: number, body: string | null, createdAt = "2026-12-04T10:00:00"): ChatMessage =>
  ({ id, conversationId: 5, senderId, body, imageUrls: [], trip: null, tripUnavailable: false, createdAt });

const direct = (overrides: Partial<Conversation> = {}): Conversation => ({
  id: 5, type: "DIRECT", name: null, createdById: 1, status: "ACTIVE", pending: false, canSend: true,
  members: [{ person: person(2, "lucas"), status: "ACTIVE", lastReadId: null }],
  lastMessage: null, unread: 0, myLastReadId: null, ...overrides,
});

const emit = (event: ChatEvent) => act(() => { socket.listeners.forEach((listener) => listener(event)); });

describe("Pomocné funkce chatu", () => {
  test("zprávy seskupí po dnech a sloučí bez duplicit podle id", () => {
    const a = message(1, 1, "a", "2026-12-03T22:00:00");
    const b = message(2, 2, "b", "2026-12-04T08:00:00");
    const merged = mergeMessages([b], [a, b]);
    expect(merged.map((m) => m.id)).toEqual([1, 2]);
    expect(groupByDay(merged).map((g) => g.day)).toEqual(["2026-12-03", "2026-12-04"]);
  });

  test("dnešek a včerejšek se popíší slovy, starší dny datem", () => {
    const now = new Date(2026, 11, 4, 12);
    expect(dayLabel("2026-12-04", "cs", now)).toBe("Dnes");
    expect(dayLabel("2026-12-03", "cs", now)).toBe("Včera");
    expect(dayLabel("2026-10-01", "cs", now)).toMatch(/1\. října/);
  });

  test("náhled poslední zprávy: moje s předponou, ve skupině jméno odesílatele, fotka slovem", () => {
    const group = direct({ type: "GROUP", name: "Island", members: [{ person: person(2, "lucas"), status: "ACTIVE", lastReadId: null }] });
    expect(previewText(message(1, 1, "Ahoj"), group, 1, t)).toBe('messages.preview_me{"text":"Ahoj"}');
    expect(previewText(message(2, 2, "Čau"), group, 1, t)).toBe("lucas: Čau");
    expect(previewText({ ...message(3, 2, null), imageUrls: ["/x"] }, direct(), 1, t)).toBe("messages.preview_photo");
  });

  test("„přečteno“ jen u mé poslední zprávy v osobní konverzaci", () => {
    const conversation = direct({ members: [{ person: person(2, "lucas"), status: "ACTIVE", lastReadId: 7 }] });
    expect(lastSeenState([message(7, 1, "x")], conversation, 1)).toEqual({ messageId: 7, seen: true });
    expect(lastSeenState([message(8, 1, "x")], conversation, 1)).toEqual({ messageId: 8, seen: false });
    expect(lastSeenState([message(8, 2, "x")], conversation, 1)).toBeNull();
  });
});

const renderThread = () => render(
  <LanguageProvider><MemoryRouter><ChatThread conversationId={5} onBack={() => {}} onRemoved={() => {}} /></MemoryRouter></LanguageProvider>,
);

describe("Otevřená konverzace", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socket.listeners.clear();
    api.markRead.mockResolvedValue(undefined);
  });

  test("ukáže zprávy, označí je jako přečtené a novou zprávu z WebSocketu připojí", async () => {
    api.get.mockResolvedValue(direct());
    api.messages.mockResolvedValue({ items: [message(1, 2, "Ahoj, kam letíš?")], hasMore: false });
    renderThread();
    expect(await screen.findByText("Ahoj, kam letíš?")).toBeInTheDocument();
    await waitFor(() => expect(api.markRead).toHaveBeenCalledWith("t", 5, 1));

    emit({ type: "TYPING", conversationId: 5, userId: 2 });
    expect(screen.getByText("lucas píše…")).toBeInTheDocument();

    emit({ type: "MESSAGE", conversationId: 5, userId: 2, message: message(2, 2, "Na Island!") });
    expect(screen.getByText("Na Island!")).toBeInTheDocument();
    expect(screen.queryByText("lucas píše…")).not.toBeInTheDocument();
    await waitFor(() => expect(api.markRead).toHaveBeenCalledWith("t", 5, 2));

    // událost z jiné konverzace se nezobrazí
    emit({ type: "MESSAGE", conversationId: 9, userId: 2, message: { ...message(3, 2, "Jinde"), conversationId: 9 } });
    expect(screen.queryByText("Jinde")).not.toBeInTheDocument();
  });

  test("Enter odešle zprávu, po přečtení druhou stranou se ukáže „Přečteno“", async () => {
    api.get.mockResolvedValue(direct());
    api.messages.mockResolvedValue({ items: [], hasMore: false });
    api.send.mockResolvedValue(message(4, 1, "Jedu taky"));
    renderThread();
    const input = await screen.findByRole("textbox", { name: "Napiš zprávu…" });
    fireEvent.change(input, { target: { value: "Jedu taky" } });
    expect(socket.sendTyping).toHaveBeenCalledWith(5);
    fireEvent.keyDown(input, { key: "Enter" });
    expect(api.send).toHaveBeenCalledWith("t", 5, { body: "Jedu taky", images: [], tripId: null });
    expect(await screen.findByText("Jedu taky")).toBeInTheDocument();
    expect(screen.getByText(/Odesláno/)).toBeInTheDocument();
    expect(input).toHaveValue("");

    emit({ type: "READ", conversationId: 5, userId: 2, lastReadId: 4 });
    expect(screen.getByText(/Přečteno/)).toBeInTheDocument();
  });

  test("žádost o zprávu: místo psaní přijmout / odmítnout, bez označení jako přečtené", async () => {
    api.get.mockResolvedValue(direct({ status: "REQUEST", canSend: false }));
    api.messages.mockResolvedValue({ items: [message(1, 2, "Ahoj, neznáme se")], hasMore: false });
    api.accept.mockResolvedValue(direct());
    renderThread();
    expect(await screen.findByText("lucas ti chce poslat zprávu")).toBeInTheDocument();
    expect(screen.queryByRole("textbox")).not.toBeInTheDocument();
    expect(api.markRead).not.toHaveBeenCalled();
    fireEvent.click(screen.getByRole("button", { name: "Přijmout" }));
    expect(await screen.findByRole("textbox", { name: "Napiš zprávu…" })).toBeInTheDocument();
  });
});

describe("Fotky ve zprávě", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socket.listeners.clear();
    api.markRead.mockResolvedValue(undefined);
    URL.createObjectURL = vi.fn(() => "blob:nahled");
    URL.revokeObjectURL = vi.fn();
  });

  const jpeg = (name: string) => new File(["x"], name, { type: "image/jpeg" });

  test("výběr více souborů najednou (i ze složek – konkrétní formáty místo image/*), odebrání a odeslání alba", async () => {
    api.get.mockResolvedValue(direct());
    api.messages.mockResolvedValue({ items: [], hasMore: false });
    api.send.mockResolvedValue({ ...message(9, 1, null), imageUrls: ["/a", "/b"] });
    const { container } = renderThread();
    await screen.findByRole("textbox", { name: "Napiš zprávu…" });
    const input = container.querySelector("input[type=file]") as HTMLInputElement;
    expect(input.multiple).toBe(true);
    expect(input.accept).not.toContain("image/*");
    expect(input.accept).toContain("image/jpeg");

    fireEvent.change(input, { target: { files: [jpeg("a.jpg"), jpeg("b.jpg"), jpeg("c.jpg")] } });
    expect(await screen.findByAltText("Přiložená fotka 3")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Odebrat fotku 2" }));
    expect(screen.queryByAltText("Přiložená fotka 3")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Odeslat" }));
    await waitFor(() => expect(api.send).toHaveBeenCalled());
    const sent = api.send.mock.calls[0][2];
    expect(sent.images.map((f: File) => f.name)).toEqual(["a.jpg", "c.jpg"]);
    expect(await screen.findByRole("button", { name: "Zobrazit fotky (2)" })).toBeInTheDocument();
  });

  test("víc než deset fotek se nepřiloží a uživatel se to dozví", async () => {
    api.get.mockResolvedValue(direct());
    api.messages.mockResolvedValue({ items: [], hasMore: false });
    const { container } = renderThread();
    await screen.findByRole("textbox", { name: "Napiš zprávu…" });
    const input = container.querySelector("input[type=file]") as HTMLInputElement;
    fireEvent.change(input, { target: { files: Array.from({ length: 12 }, (_, i) => jpeg(`${i}.jpg`)) } });
    expect(await screen.findByAltText("Přiložená fotka 10")).toBeInTheDocument();
    expect(screen.queryByAltText("Přiložená fotka 11")).not.toBeInTheDocument();
    expect(alerts.showAlert).toHaveBeenCalledWith("Do jedné zprávy můžeš přiložit nejvýš 10 fotek.", "error");
    expect(screen.getByRole("button", { name: "Přiložit fotky" })).toBeDisabled();
  });

  test("vložení obrázku ze schránky do pole pro psaní", async () => {
    api.get.mockResolvedValue(direct());
    api.messages.mockResolvedValue({ items: [], hasMore: false });
    renderThread();
    const textbox = await screen.findByRole("textbox", { name: "Napiš zprávu…" });
    fireEvent.paste(textbox, { clipboardData: { files: [jpeg("screenshot.png")] } });
    expect(await screen.findByAltText("Přiložená fotka 1")).toBeInTheDocument();
  });
});

describe("Stránka zpráv", () => {
  beforeEach(() => {
    vi.clearAllMocks();
    socket.listeners.clear();
  });

  test("rozdělí konverzace na Konverzace a Žádosti a po události seznam obnoví", async () => {
    api.list.mockResolvedValue([
      direct({ id: 5, lastMessage: message(1, 2, "Ahoj"), unread: 1 }),
      direct({ id: 6, status: "REQUEST", members: [{ person: person(3, "noah"), status: "ACTIVE", lastReadId: null }],
        lastMessage: { ...message(2, 3, "Můžu se zeptat?"), conversationId: 6 } }),
    ]);
    render(<LanguageProvider><MemoryRouter initialEntries={["/messages"]}>
      <Routes><Route path="/messages" element={<MessagesPage />} /></Routes>
    </MemoryRouter></LanguageProvider>);

    const item = await screen.findByRole("link", { name: /lucas/ });
    expect(item).toHaveAttribute("href", "/messages/5");
    expect(screen.getByLabelText("Nepřečtené: 1")).toHaveTextContent("1");
    expect(screen.queryByText("noah")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("tab", { name: /Žádosti/ }));
    expect(screen.getByRole("link", { name: /noah/ })).toHaveAttribute("href", "/messages/6");

    vi.useFakeTimers();
    emit({ type: "CONVERSATION", conversationId: 5 });
    act(() => { vi.advanceTimersByTime(400); });
    vi.useRealTimers();
    expect(api.list).toHaveBeenCalledTimes(2);
    // počká na doběhnutí obnovení seznamu
    await act(async () => {});
  });
});

describe("Hledání v konverzacích", () => {
  beforeEach(() => vi.clearAllMocks());

  test("hledá podle jména i textu zprávy bez ohledu na diakritiku, filtr ukáže jen nepřečtené", async () => {
    api.list.mockResolvedValue([
      direct({ id: 5, lastMessage: message(1, 2, "Jedeme na Island?"), unread: 1 }),
      direct({ id: 7, members: [{ person: { ...person(4, "elena8"), fullName: "Elena Růžičková" }, status: "ACTIVE", lastReadId: null }],
        lastMessage: { ...message(3, 4, "Díky za fotky"), conversationId: 7 } }),
    ]);
    render(<LanguageProvider><MemoryRouter initialEntries={["/messages"]}>
      <Routes><Route path="/messages" element={<MessagesPage />} /></Routes>
    </MemoryRouter></LanguageProvider>);
    await screen.findByRole("link", { name: /lucas/ });
    const search = screen.getByRole("searchbox", { name: "Hledat v konverzacích" });

    fireEvent.change(search, { target: { value: "ruzick" } });
    expect(screen.getByRole("link", { name: /Elena/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /lucas/ })).not.toBeInTheDocument();

    fireEvent.change(search, { target: { value: "island" } });
    expect(screen.getByRole("link", { name: /lucas/ })).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "xyz" } });
    expect(screen.getByText("Nic nenalezeno.")).toBeInTheDocument();

    fireEvent.change(search, { target: { value: "" } });
    fireEvent.click(screen.getByRole("button", { name: /Nepřečtené/ }));
    expect(screen.getByRole("link", { name: /lucas/ })).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Elena/ })).not.toBeInTheDocument();
  });
});
