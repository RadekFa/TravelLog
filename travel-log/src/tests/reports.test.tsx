import { render, screen, fireEvent, waitFor, within } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import ReportDialog from "../components/ReportDialog";
import AdminReports from "../components/AdminReports";
import CommentThread, { type ThreadComment } from "../components/CommentThread";
import { PostMenu } from "../components/FeedPost";
import NotificationBell from "../components/NotificationBell";
import type { ReportedItem } from "../services/reportsApi";
import type { Person } from "../services/socialApi";

const person = (id: number, username: string): Person =>
  ({ id, username, fullName: null, avatarUrl: null, relation: "FRIEND", followsMe: 'NONE' as const });

const reports = vi.hoisted(() => ({ report: vi.fn(), list: vi.fn(), count: vi.fn(), resolve: vi.fn() }));
const admin = vi.hoisted(() => ({ deletePhoto: vi.fn() }));
const notifications = vi.hoisted(() => ({ get: vi.fn(), markSeen: vi.fn() }));
const alert = vi.hoisted(() => ({ showAlert: vi.fn() }));
vi.mock("../services/reportsApi", async (original) => ({ ...(await original<typeof import("../services/reportsApi")>()), reportsApi: reports }));
vi.mock("../services/adminApi", () => ({ adminApi: admin }));
vi.mock("../services/notificationsApi", () => ({ notificationsApi: notifications }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token", user: { id: 1, username: "ja" } }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs" } }) }));
vi.mock("../context/AlertToastContext", () => ({ useAlertToast: () => alert }));
vi.mock("../context/AchievementToastContext", () => ({ useAchievementToast: () => ({ showAchievement: vi.fn() }) }));

const ui = (node: React.ReactNode) => render(<LanguageProvider><MemoryRouter>{node}</MemoryRouter></LanguageProvider>);

const item = (overrides: Partial<ReportedItem> = {}): ReportedItem => ({
  targetType: "COMMENT", targetId: 31, tripId: 7, countryCode: "gr", owner: { id: 3, username: "ota" }, ownerBlocked: false, canBlock: true,
  exists: true, text: "Kupte levné hodinky!", photos: [], reports: 2, reasons: { SPAM: 2 }, details: ["Reklama"],
  firstReportedAt: "2026-12-01T10:00:00", lastReportedAt: "2026-12-02T08:00:00", resolution: null, resolvedAt: null, resolvedBy: null,
  ...overrides,
});

describe("Nahlášení obsahu – uživatel", () => {
  beforeEach(() => vi.clearAllMocks());

  test("dialog vyžaduje důvod, odešle ho s popisem a poděkuje", async () => {
    reports.report.mockResolvedValue(undefined);
    const onClose = vi.fn();
    ui(<ReportDialog targetType="TRIP" targetId={7} onClose={onClose} />);
    const dialog = screen.getByRole("dialog", { name: "Nahlásit cestu" });
    const submit = within(dialog).getByRole("button", { name: /^Nahlásit$/ });
    expect(submit).toBeDisabled();
    fireEvent.click(within(dialog).getByRole("radio", { name: /Urážlivé nebo nenávistné/ }));
    fireEvent.change(within(dialog).getByLabelText("Doplňující popis (nepovinný)"), { target: { value: " Urážky v popisku " } });
    fireEvent.click(submit);
    await waitFor(() => expect(onClose).toHaveBeenCalled());
    expect(reports.report).toHaveBeenCalledWith("token", "TRIP", 7, "OFFENSIVE", "Urážky v popisku");
    expect(alert.showAlert).toHaveBeenCalledWith("Díky! Nahlášení prověří administrátor.", "success");
  });

  test("nepovedené odeslání nechá dialog otevřený s hláškou", async () => {
    reports.report.mockRejectedValue(new Error("HTTP 500"));
    const onClose = vi.fn();
    ui(<ReportDialog targetType="COMMENT" targetId={31} onClose={onClose} />);
    fireEvent.click(screen.getByRole("radio", { name: /Spam nebo reklama/ }));
    fireEvent.click(screen.getByRole("button", { name: /^Nahlásit$/ }));
    expect(await screen.findByRole("alert")).toHaveTextContent("Nahlášení se nepodařilo odeslat");
    expect(onClose).not.toHaveBeenCalled();
  });

  test("nabídka příspěvku nabídne nahlášení cesty", async () => {
    ui(<PostMenu user={person(2, "ema")} reportTripId={7} />);
    fireEvent.click(screen.getByRole("button", { name: "Možnosti příspěvku" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Nahlásit cestu/ }));
    expect(await screen.findByRole("dialog", { name: "Nahlásit cestu" })).toBeInTheDocument();
  });

  test("u komentářů: cizí jde nahlásit, vlastní ne", async () => {
    const actions = { busy: false, onLike: vi.fn(), onEdit: vi.fn(), onDelete: vi.fn(), onReply: vi.fn() };
    const { unmount } = ui(<CommentThread comments={[
      { id: 32, author: person(1, "ja"), text: "Díky", createdAt: "2026-12-01T11:00:00", canEdit: true, canDelete: true },
    ] as ThreadComment[]} {...actions} />);
    fireEvent.click(screen.getByRole("button", { name: "Další možnosti" }));
    expect(await screen.findByRole("menuitem", { name: /Upravit/ })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Nahlásit komentář/ })).toBeNull();
    unmount();
    ui(<CommentThread comments={[
      { id: 31, author: person(2, "ema"), text: "Krása", createdAt: "2026-12-01T10:00:00", canEdit: false, canDelete: false },
    ] as ThreadComment[]} {...actions} />);
    fireEvent.click(screen.getByRole("button", { name: "Další možnosti" }));
    fireEvent.click(await screen.findByRole("menuitem", { name: /Nahlásit komentář/ }));
    expect(await screen.findByRole("dialog", { name: "Nahlásit komentář" })).toBeInTheDocument();
  });
});

describe("Nahlášení obsahu – administrace", () => {
  beforeEach(() => vi.clearAllMocks());

  test("fronta ukáže obsah s důvody a po smazání komentáře ho odebere ze seznamu", async () => {
    reports.list.mockResolvedValue([item(), item({ targetType: "TRIP", targetId: 7, text: null, reports: 1, reasons: { PRIVACY: 1 }, details: [],
      photos: [{ id: 5, url: "/api/files/a.jpg", video: false }] })]);
    reports.resolve.mockResolvedValue(undefined);
    const onCount = vi.fn();
    ui(<AdminReports onCountChange={onCount} />);
    expect(await screen.findByText("Kupte levné hodinky!")).toBeInTheDocument();
    expect(screen.getByText("Spam nebo reklama ×2")).toBeInTheDocument();
    expect(screen.getByText("„Reklama“")).toBeInTheDocument();
    expect(screen.getByText("Cesta nemá popisek – zkontroluj fotky.")).toBeInTheDocument();
    expect(onCount).toHaveBeenCalledWith(2);
    // u cesty bez popisku není co mazat, jde jen ponechat nebo zablokovat autora
    expect(screen.queryByRole("button", { name: /Smazat popisek/ })).toBeNull();

    fireEvent.click(screen.getByRole("button", { name: /Smazat komentář/ }));
    await waitFor(() => expect(reports.resolve).toHaveBeenCalledWith("token", "COMMENT", 31, "REMOVE"));
    await waitFor(() => expect(screen.queryByText("Kupte levné hodinky!")).toBeNull());
    expect(onCount).toHaveBeenLastCalledWith(1);
    expect(alert.showAlert).toHaveBeenCalledWith("Obsah je odstraněný, autor dostal upozornění.", "success");
  });

  test("vyřízené ukáže výsledek bez akcí a prázdná fronta pochválí komunitu", async () => {
    reports.list.mockImplementation(async (_token: string, resolved: boolean) => resolved
      ? [item({ resolution: "KEPT", resolvedAt: "2026-12-02T09:00:00", resolvedBy: "moderator" })] : []);
    ui(<AdminReports />);
    expect(await screen.findByText("Nic nečeká na vyřízení. Komunita je v pohodě.")).toBeInTheDocument();
    fireEvent.click(screen.getByRole("button", { name: "Vyřízené" }));
    expect(await screen.findByText(/Ponecháno · moderator/)).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: /Ponechat/ })).toBeNull();
  });
  test("nahlášená zpráva: jen její obsah s poznámkou o soukromí, bez odkazu na cestu a mazání jednotlivých fotek", async () => {
    reports.list.mockResolvedValue([item({ targetType: "MESSAGE", targetId: 44, tripId: null, countryCode: null, text: "Urážka",
      reasons: { OFFENSIVE: 1 }, reports: 1, details: [], photos: [{ id: 9, url: "/api/files/messages/5/a.jpg", video: false }] })]);
    reports.resolve.mockResolvedValue(undefined);
    ui(<AdminReports />);
    expect(await screen.findByText("Urážka")).toBeInTheDocument();
    expect(screen.getByText("Zpráva")).toBeInTheDocument();
    expect(screen.getByText(/Soukromá zpráva – vidíš jen ji/)).toBeInTheDocument();
    expect(screen.queryByRole("link", { name: /Otevřít cestu/ })).toBeNull();
    expect(screen.queryByRole("button", { name: "Smazat fotku" })).toBeNull();
    fireEvent.click(screen.getByRole("button", { name: /Smazat zprávu/ }));
    await waitFor(() => expect(reports.resolve).toHaveBeenCalledWith("token", "MESSAGE", 44, "REMOVE"));
  });
});

describe("Upozornění od moderátora", () => {
  test("místo autora ukáže moderátora a vede na cestu", async () => {
    notifications.get.mockResolvedValue({ unread: 1, items: [
      { type: "MODERATION_COMMENT", actor: null, date: "2026-12-02T09:00:00", tripId: 7, countryCode: "gr", text: null, followsMe: 'NONE' as const, unread: true },
    ] });
    notifications.markSeen.mockResolvedValue(undefined);
    ui(<NotificationBell />);
    fireEvent.click(await screen.findByRole("button", { name: "Upozornění, nepřečtená: 1" }));
    const panel = await screen.findByRole("dialog", { name: "Upozornění" });
    expect(panel).toHaveTextContent("Moderátor po nahlášení odstranil tvůj komentář u cesty Řecko");
    expect(panel.querySelector("a")).toHaveAttribute("href", "/trips/7");
  });

  test("odebraná zpráva: upozornění bez obsahu vede na zprávy", async () => {
    notifications.get.mockResolvedValue({ unread: 1, items: [
      { type: "MODERATION_MESSAGE", actor: null, date: "2026-12-02T09:00:00", tripId: null, countryCode: null, text: null, unread: true },
    ] });
    notifications.markSeen.mockResolvedValue(undefined);
    ui(<NotificationBell />);
    fireEvent.click(await screen.findByRole("button", { name: "Upozornění, nepřečtená: 1" }));
    const panel = await screen.findByRole("dialog", { name: "Upozornění" });
    expect(panel).toHaveTextContent("Moderátor po nahlášení odstranil tvou zprávu");
    expect(panel.querySelector("a")).toHaveAttribute("href", "/messages");
  });
});
