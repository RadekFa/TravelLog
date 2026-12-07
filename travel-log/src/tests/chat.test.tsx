import { act, fireEvent, render, screen, waitFor, within } from "@testing-library/react";
import { MemoryRouter, Route, Routes } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import ChatThread from "../components/chat/ChatThread";
import MessagesPage from "../pages/MessagesPage";
import type { ChatEvent, ChatMessage, Conversation } from "../services/messagesApi";
import type { Person } from "../services/socialApi";
import {
  applyUpdate, dayLabel, firstUnreadId, groupByDay, groupReactions, lastSeenState, mergeMessages, previewText, quoteText,
} from "../utils/chat";

const api = vi.hoisted(() => ({
  list: vi.fn(), get: vi.fn(), messages: vi.fn(), send: vi.fn(), markRead: vi.fn(), accept: vi.fn(), decline: vi.fn(),
  react: vi.fn(), unreact: vi.fn(), deleteMessage: vi.fn(),
}));
const socket = vi.hoisted(() => ({
  listeners: new Set<(event: unknown) => void>(),
  sendTyping: vi.fn(),
}));
vi.mock("../services/messagesApi", () => ({ messagesApi: api }));
const reports = vi.hoisted(() => ({ report: vi.fn() }));
vi.mock("../services/reportsApi", async (original) => ({ ...(await original<typeof import("../services/reportsApi")>()), reportsApi: reports }));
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
  ({ id, conversationId: 5, senderId, body, imageUrls: [], trip: null, tripUnavailable: false, replyTo: null, reactions: [], deleted: false, createdAt });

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

  test("reakce seskupí podle emoji v pořadí nabídky a označí moji", () => {
    const groups = groupReactions([
      { userId: 2, reaction: "FIRE" }, { userId: 1, reaction: "HEART" }, { userId: 3, reaction: "FIRE" }, { userId: 4, reaction: "XXX" },
    ], 1);
    expect(groups).toEqual([
      { code: "HEART", userIds: [1], mine: true },
      { code: "FIRE", userIds: [2, 3], mine: false },
    ]);
  });

  test("smazání zprávy vyprázdní i citace v odpovědích; nová zpráva se změnou nepřidá", () => {
    const original = message(1, 2, "Kdy letíš?");
    const reply = { ...message(2, 1, "V pátek"), replyTo: { id: 1, senderId: 2, body: "Kdy letíš?", imageCount: 0, trip: false, deleted: false } };
    const deleted = { ...original, body: null, deleted: true };
    const result = applyUpdate([original, reply], deleted);
    expect(result[0].deleted).toBe(true);
    expect(result[1].replyTo).toEqual({ id: 1, senderId: 2, body: null, imageCount: 0, trip: false, deleted: true });
    expect(applyUpdate([original], message(9, 2, "jiná"))).toEqual([original]);
    expect(previewText(deleted, direct(), 1, t)).toBe("messages.deleted");
    expect(quoteText(result[1].replyTo!, t)).toBe("messages.deleted");
    expect(quoteText({ id: 3, senderId: 2, body: null, imageCount: 2, trip: false, deleted: false }, t)).toBe('messages.preview_photos{"count":2}');
  });

  test("první nepřečtená je první cizí zpráva za mou hranicí přečtení", () => {
    const list = [message(1, 2, "a"), message(2, 1, "b"), message(3, 1, "c"), message(4, 2, "d")];
    expect(firstUnreadId(list, 1, 1)).toBe(4);
    expect(firstUnreadId(list, null, 1)).toBe(1);
    expect(firstUnreadId(list, 4, 1)).toBeNull();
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
    localStorage.clear();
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

  test("odpověď na zprávu: citace nad polem, odeslání s odkazem na zprávu, Escape odpověď zruší", async () => {
    api.get.mockResolvedValue(direct());
    api.messages.mockResolvedValue({ items: [message(1, 2, "Kdy letíš?")], hasMore: false });
    api.send.mockResolvedValue({ ...message(2, 1, "V pátek"),
      replyTo: { id: 1, senderId: 2, body: "Kdy letíš?", imageCount: 0, trip: false, deleted: false } });
    renderThread();
    await screen.findByText("Kdy letíš?");
    const input = screen.getByRole("textbox", { name: "Napiš zprávu…" });

    fireEvent.click(screen.getByRole("button", { name: "Odpovědět" }));
    expect(screen.getByText("Odpovídáš uživateli lucas")).toBeInTheDocument();
    fireEvent.keyDown(input, { key: "Escape" });
    expect(screen.queryByText("Odpovídáš uživateli lucas")).not.toBeInTheDocument();

    fireEvent.click(screen.getByRole("button", { name: "Odpovědět" }));
    fireEvent.change(input, { target: { value: "V pátek" } });
    fireEvent.keyDown(input, { key: "Enter" });
    expect(api.send).toHaveBeenCalledWith("t", 5, { body: "V pátek", images: [], tripId: null, replyToId: 1 });
    expect(await screen.findByRole("button", { name: "Odpověď na zprávu od lucas: Kdy letíš?" })).toBeInTheDocument();
    expect(screen.queryByText("Odpovídáš uživateli lucas")).not.toBeInTheDocument();
  });

  test("reakce: výběr emoji, čip pod zprávou, opětovným klepnutím se zruší; reakce druhých přijdou WebSocketem", async () => {
    api.get.mockResolvedValue(direct());
    const original = message(1, 2, "Fotka z Islandu");
    api.messages.mockResolvedValue({ items: [original], hasMore: false });
    api.react.mockResolvedValue({ ...original, reactions: [{ userId: 1, reaction: "HEART" }] });
    api.unreact.mockResolvedValue(original);
    renderThread();
    await screen.findByText("Fotka z Islandu");

    fireEvent.click(screen.getByRole("button", { name: "Reagovat" }));
    fireEvent.click(screen.getByRole("menuitemradio", { name: "Srdce" }));
    expect(api.react).toHaveBeenCalledWith("t", 5, 1, "HEART");
    const chip = await screen.findByRole("button", { name: "Srdce: Ty" });
    expect(chip).toHaveAttribute("aria-pressed", "true");

    fireEvent.click(chip);
    await waitFor(() => expect(api.unreact).toHaveBeenCalledWith("t", 5, 1));
    await waitFor(() => expect(screen.queryByRole("button", { name: "Srdce: Ty" })).not.toBeInTheDocument());

    emit({ type: "UPDATED", conversationId: 5, message: { ...original, reactions: [{ userId: 2, reaction: "LAUGH" }] } });
    expect(screen.getByRole("button", { name: "Smích: lucas" })).toHaveAttribute("aria-pressed", "false");
  });

  test("smazání vlastní zprávy po potvrzení; cizí zprávu smazat nejde", async () => {
    api.get.mockResolvedValue(direct());
    api.messages.mockResolvedValue({ items: [message(1, 2, "Ahoj"), message(2, 1, "Překlep")], hasMore: false });
    api.deleteMessage.mockResolvedValue(undefined);
    renderThread();
    await screen.findByText("Překlep");
    const deletes = screen.getAllByRole("button", { name: "Smazat" });
    expect(deletes).toHaveLength(1);

    fireEvent.click(deletes[0]);
    expect(screen.getByRole("dialog", { name: "Smazat zprávu?" })).toBeInTheDocument();
    fireEvent.click(within(screen.getByRole("dialog")).getByRole("button", { name: "Smazat" }));
    await waitFor(() => expect(api.deleteMessage).toHaveBeenCalledWith("t", 5, 2));
    expect(await screen.findByText("Zpráva byla smazána")).toBeInTheDocument();
    expect(screen.queryByText("Překlep")).not.toBeInTheDocument();
    expect(screen.queryByRole("dialog")).not.toBeInTheDocument();
  });

  test("cizí zprávu jde nahlásit (i v nepřijaté žádosti o zprávu), vlastní ne", async () => {
    api.get.mockResolvedValue(direct());
    api.messages.mockResolvedValue({ items: [message(1, 2, "Urážka"), message(2, 1, "Moje")], hasMore: false });
    reports.report.mockResolvedValue(undefined);
    const first = renderThread();
    await screen.findByText("Moje");
    const flags = screen.getAllByRole("button", { name: "Nahlásit zprávu" });
    expect(flags).toHaveLength(1);
    fireEvent.click(flags[0]);
    const dialog = await screen.findByRole("dialog", { name: "Nahlásit zprávu" });
    expect(dialog).toHaveTextContent("Administrátor uvidí jen tuto zprávu");
    fireEvent.click(within(dialog).getByRole("radio", { name: /Urážlivé nebo nenávistné/ }));
    fireEvent.click(within(dialog).getByRole("button", { name: /^Nahlásit$/ }));
    await waitFor(() => expect(reports.report).toHaveBeenCalledWith("t", "MESSAGE", 1, "OFFENSIVE", ""));
    first.unmount();

    // žádost o zprávu: odpovědět ani reagovat nejde, nahlásit ano
    api.get.mockResolvedValue(direct({ status: "REQUEST", canSend: false }));
    api.messages.mockResolvedValue({ items: [message(3, 2, "Levné letenky!")], hasMore: false });
    renderThread();
    await screen.findByText("Levné letenky!");
    expect(screen.getByRole("button", { name: "Nahlásit zprávu" })).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Odpovědět" })).not.toBeInTheDocument();
  });

  test("oddělovač „Nové zprávy“ stojí před první nepřečtenou zprávou", async () => {
    api.get.mockResolvedValue(direct({ myLastReadId: 1 }));
    api.messages.mockResolvedValue({ items: [message(1, 2, "Stará"), message(2, 2, "Nová"), message(3, 2, "Ještě novější")], hasMore: false });
    renderThread();
    await screen.findByText("Nová");
    const divider = screen.getByRole("separator");
    expect(divider).toHaveTextContent("Nové zprávy");
    expect(divider.nextElementSibling).toHaveAttribute("id", "chat-message-2");
  });

  test("rozepsaný text zůstane uložený pro konverzaci a po odeslání zmizí", async () => {
    api.get.mockResolvedValue(direct());
    api.messages.mockResolvedValue({ items: [], hasMore: false });
    api.send.mockResolvedValue(message(4, 1, "Ahoj"));
    const first = renderThread();
    const input = await screen.findByRole("textbox", { name: "Napiš zprávu…" });
    fireEvent.change(input, { target: { value: "Rozepsaná zpráva" } });
    first.unmount();

    renderThread();
    const again = await screen.findByRole("textbox", { name: "Napiš zprávu…" });
    expect(again).toHaveValue("Rozepsaná zpráva");
    fireEvent.change(again, { target: { value: "Ahoj" } });
    fireEvent.keyDown(again, { key: "Enter" });
    await waitFor(() => expect(again).toHaveValue(""));
    expect(localStorage.getItem("chat-draft:1:5")).toBeNull();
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
