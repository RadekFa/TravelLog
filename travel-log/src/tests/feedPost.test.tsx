import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import FeedPost from "../components/FeedPost";
import FriendsPage from "../pages/FriendsPage";
import { dateRange, timeAgo } from "../utils/timeAgo";
import { countMedia, coverPhoto, isVideoFile, MediaTooLargeError, prepareMediaForUpload } from "../utils/media";
import type { FeedItem, Person } from "../services/socialApi";

const person = (id: number, username: string): Person =>
  ({ id, username, fullName: null, avatarUrl: null, relation: "FRIEND", followsMe: 'NONE' as const });
const ema = person(2, "ema");
const ota = person(3, "ota");

const tripItem = (overrides: Partial<FeedItem> = {}): FeedItem => ({
  type: "TRIP", user: ema, date: "2026-11-20T10:00:00", tripId: 7, countryCode: "no", achievementCode: null,
  likes: 1, comments: 3, likedByMe: false,
  likers: [ota],
  latestComments: [
    { id: 31, author: ota, text: "Nádhera!", createdAt: "2026-11-21T10:00:00", replies: 0 },
    { id: 32, author: ema, text: "Díky!", createdAt: "2026-11-21T11:00:00", replies: 0 },
  ],
  trip: {
    id: 7, country: { isoCode: "no", continent: "EU" }, arrivalDate: "2025-06-01", departureDate: "2025-06-08",
    note: "Fjordy a Trolltunga", transportMode: "CAR",
    photos: [
      { id: 1, url: "/api/files/a.jpg", caption: null, createdAt: "2025-06-02T10:00:00", entryId: null },
      { id: 2, url: "/api/files/b.jpg", caption: null, createdAt: "2025-06-03T10:00:00", entryId: null },
    ],
    entries: [{ id: 5, entryDate: "2025-06-02", title: "Trolltunga", text: null, mood: "TIRED", placeName: null, latitude: null, longitude: null }],
  },
  ...overrides,
});

const reactions = (likes: number, likedByMe: boolean, comments: { id: number; author: Person; text: string; canDelete: boolean }[]) => ({
  likes, likedByMe, mine: false, likers: likedByMe ? [person(1, "ja"), ota] : [ota],
  comments: comments.map((c) => ({ ...c, createdAt: "2026-11-21T10:00:00" })),
  newlyUnlocked: [],
});
const THREAD = [
  { id: 10, author: person(4, "iva"), text: "První!", canDelete: false },
  { id: 11, author: ota, text: "Nádhera!", canDelete: false },
  { id: 12, author: ema, text: "Díky!", canDelete: false },
];

const api = vi.hoisted(() => ({
  get: vi.fn(), like: vi.fn(), unlike: vi.fn(), comment: vi.fn(), deleteComment: vi.fn(), editComment: vi.fn(),
  likeComment: vi.fn(), unlikeComment: vi.fn(),
}));
const social = vi.hoisted(() => ({ feed: vi.fn(), block: vi.fn(), myActivity: vi.fn() }));
vi.mock("../services/reactionsApi", () => ({ reactionsApi: api, COMMENT_MAX_LENGTH: 500 }));
vi.mock("../services/socialApi", () => ({ socialApi: social }));
vi.mock("../context/AuthContext", () => ({ useAuth: () => ({ token: "token", user: { username: "ja" } }) }));
vi.mock("../context/SettingsContext", () => ({ useSettings: () => ({ settings: { language: "cs", profileVisibility: "FOLLOWERS", activityAudience: "FOLLOWERS" } }) }));
vi.mock("../context/AchievementToastContext", () => ({ useAchievementToast: () => ({ showAchievement: vi.fn() }) }));
vi.mock("../context/FriendsContext", () => ({ useFriends: () => ({ incomingRequests: 0 }) }));
vi.mock("../context/AlertToastContext", () => ({ useAlertToast: () => ({ showAlert: vi.fn() }) }));

const renderUi = (ui: React.ReactNode) => render(<LanguageProvider><MemoryRouter>{ui}</MemoryRouter></LanguageProvider>);

describe("Příspěvek cesty v Aktivitě", () => {
  beforeEach(() => vi.clearAllMocks());

  test("ukáže galerii, popisek, lajkující a poslední komentáře", () => {
    renderUi(<FeedPost item={tripItem()} />);
    expect(screen.getByText("1/2")).toBeInTheDocument();
    expect(screen.getByText("Fjordy a Trolltunga")).toBeInTheDocument();
    expect(screen.getByText("Líbí se uživateli ota")).toBeInTheDocument();
    expect(screen.getByText("Nádhera!")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "Zobrazit všechny komentáře (3)" })).toBeInTheDocument();
    expect(document.querySelector(".tp-when")).toHaveTextContent("8 dní");
    expect(screen.getByText("1 zápisek")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Otevřít cestu" })).toHaveAttribute("href", "/trips/7");
  });

  test("dvojklik na fotku dá lajk hned a druhý dvojklik ho nezruší", async () => {
    api.like.mockResolvedValue(reactions(2, true, THREAD));
    const { container } = renderUi(<FeedPost item={tripItem()} />);
    fireEvent.doubleClick(container.querySelector(".tp-media")!);
    expect(screen.getByRole("button", { name: "Zrušit lajk" })).toHaveAttribute("aria-pressed", "true");
    expect(container.querySelector(".tp-burst")).not.toBeNull();
    await waitFor(() => expect(screen.getByText("Líbí se uživateli ja a 1 dalšímu")).toBeInTheDocument());
    fireEvent.doubleClick(container.querySelector(".tp-media")!);
    expect(api.like).toHaveBeenCalledTimes(1);
    expect(api.unlike).not.toHaveBeenCalled();
  });

  test("nepovedený lajk se vrátí zpět", async () => {
    api.like.mockRejectedValue(new Error("offline"));
    renderUi(<FeedPost item={tripItem()} />);
    fireEvent.click(screen.getByRole("button", { name: "To se mi líbí" }));
    expect(await screen.findByRole("alert")).toBeInTheDocument();
    expect(screen.getByRole("button", { name: "To se mi líbí" })).toHaveAttribute("aria-pressed", "false");
  });

  test("načte celé vlákno a nový komentář se ukáže pod příspěvkem", async () => {
    api.get.mockResolvedValue(reactions(1, false, THREAD));
    api.comment.mockResolvedValue(reactions(1, false, [...THREAD, { id: 13, author: person(1, "ja"), text: "Taky chci!", canDelete: true }]));
    renderUi(<FeedPost item={tripItem()} />);
    fireEvent.click(screen.getByRole("button", { name: "Zobrazit všechny komentáře (3)" }));
    expect(await screen.findByText("První!")).toBeInTheDocument();

    const input = screen.getByPlaceholderText("Přidat komentář…");
    fireEvent.change(input, { target: { value: "Taky chci!" } });
    fireEvent.click(screen.getByRole("button", { name: "Odeslat" }));
    expect(await screen.findByText("Taky chci!")).toBeInTheDocument();
    expect(api.comment).toHaveBeenCalledWith("token", 7, "Taky chci!", undefined);
    expect(input).toHaveValue("");
    // vlastní komentář má v bublině nabídku „⋯“ se smazáním
    fireEvent.click(screen.getAllByRole("button", { name: "Další možnosti" }).at(-1)!);
    expect(screen.getByRole("menuitem", { name: "Smazat" })).toBeInTheDocument();
  });

  test("video v galerii se přehrává ve feedu se ztlumeným zvukem, který jde zapnout", () => {
    const base = tripItem().trip!;
    const item = tripItem({ trip: { ...base, photos: [{ ...base.photos[0], id: 9, url: "/api/files/clip.mp4", video: true }] } });
    const { container } = renderUi(<FeedPost item={item} />);
    const video = container.querySelector(".tp-video video") as HTMLVideoElement;
    expect(video).not.toBeNull();
    expect(video.muted).toBe(true);
    fireEvent.click(screen.getByRole("button", { name: "Zapnout zvuk" }));
    expect(video.muted).toBe(false);
    expect(screen.getByRole("button", { name: "Vypnout zvuk" })).toHaveAttribute("aria-pressed", "true");
  });

  test("vlastní komentář jde upravit přímo pod příspěvkem a označí se jako upravený", async () => {
    const me = person(1, "ja");
    const item = tripItem({ comments: 1, latestComments: [{ id: 21, author: me, text: "Krása", createdAt: "2026-11-21T10:00:00", canEdit: true, canDelete: true }] });
    api.editComment.mockResolvedValue({ ...reactions(1, false, []), comments: [
      { id: 21, author: me, text: "Krása!", createdAt: "2026-11-21T10:00:00", canDelete: true, canEdit: true, edited: true },
    ] });
    renderUi(<FeedPost item={item} />);
    fireEvent.click(screen.getByRole("button", { name: "Další možnosti" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Upravit" }));
    const input = screen.getByRole("textbox", { name: "Upravit komentář" });
    fireEvent.change(input, { target: { value: "Krása!" } });
    fireEvent.click(screen.getByRole("button", { name: "Uložit úpravu" }));
    expect(await screen.findByText("Krása!")).toBeInTheDocument();
    expect(api.editComment).toHaveBeenCalledWith("token", 7, 21, "Krása!");
    expect(screen.getByText(/upraveno/)).toBeInTheDocument();
    // smazání se nejdřív potvrzuje přímo v nabídce
    fireEvent.click(screen.getByRole("button", { name: "Další možnosti" }));
    fireEvent.click(screen.getByRole("menuitem", { name: "Smazat" }));
    expect(screen.getByText("Smazat komentář?")).toBeInTheDocument();
    expect(api.deleteComment).not.toHaveBeenCalled();
  });

  test("cizí komentář nemá nabídku úprav, ale jde lajkovat a odpovědět na něj", async () => {
    api.likeComment.mockResolvedValue({ ...reactions(1, false, []), comments: [
      { id: 31, author: ota, text: "Nádhera!", createdAt: "2026-11-21T10:00:00", canDelete: false, canEdit: false, likes: 1, likedByMe: true },
    ] });
    api.comment.mockResolvedValue({ ...reactions(1, false, []), comments: [
      { id: 31, author: ota, text: "Nádhera!", createdAt: "2026-11-21T10:00:00", canDelete: false },
      { id: 40, author: person(1, "ja"), text: "Že jo!", createdAt: "2026-11-22T10:00:00", canDelete: true, canEdit: true, parentId: 31 },
    ] });
    renderUi(<FeedPost item={tripItem()} />);
    // cizí komentář má v nabídce „⋯“ jen nahlášení, ne úpravu ani smazání
    fireEvent.click(screen.getAllByRole("button", { name: "Další možnosti" })[0]);
    expect(await screen.findByRole("menuitem", { name: /Nahlásit komentář/ })).toBeInTheDocument();
    expect(screen.queryByRole("menuitem", { name: /Upravit/ })).toBeNull();
    expect(screen.queryByRole("menuitem", { name: /Smazat/ })).toBeNull();
    fireEvent.keyDown(document, { key: "Escape" });
    fireEvent.click(screen.getAllByRole("button", { name: "Lajknout komentář" })[0]);
    await waitFor(() => expect(api.likeComment).toHaveBeenCalledWith("token", 7, 31));

    fireEvent.click(screen.getAllByRole("button", { name: "Odpovědět" })[0]);
    expect(screen.getByText("Odpovídáš uživateli ota")).toBeInTheDocument();
    fireEvent.change(screen.getByPlaceholderText("Odpověz uživateli ota…"), { target: { value: "Že jo!" } });
    fireEvent.click(screen.getByRole("button", { name: "Odeslat" }));
    await waitFor(() => expect(api.comment).toHaveBeenCalledWith("token", 7, "Že jo!", 31));
    // odpověď se ukáže ve vlákně pod komentářem
    expect(await screen.findByText("Že jo!")).toBeInTheDocument();
    expect(document.querySelector(".cthread-replies")).toHaveTextContent("Že jo!");
  });

  test("nabídka příspěvku zablokuje autora po potvrzení", async () => {
    social.block.mockResolvedValue({ ...ema, relation: "BLOCKED" });
    const onBlocked = vi.fn();
    renderUi(<FeedPost item={tripItem()} onBlocked={onBlocked} />);
    fireEvent.click(screen.getByRole("button", { name: "Možnosti příspěvku" }));
    expect(screen.getByRole("menuitem", { name: "Zobrazit profil" })).toHaveAttribute("href", "/users/2");
    fireEvent.click(screen.getByRole("menuitem", { name: "Zablokovat ema" }));
    fireEvent.click(screen.getByRole("button", { name: "Zablokovat" }));
    await waitFor(() => expect(onBlocked).toHaveBeenCalledWith(2));
    expect(social.block).toHaveBeenCalledWith("token", 2);
  });

  test("cesta bez fotek se ukáže jako pohlednice s názvem země a daty", () => {
    const item = tripItem({ trip: { ...tripItem().trip!, photos: [] } });
    const { container } = renderUi(<FeedPost item={item} />);
    expect(container.querySelector(".tp-media.postcard")).not.toBeNull();
    expect(screen.getAllByText("Norsko").length).toBeGreaterThan(0);
  });
});

describe("Aktivita – proud příspěvků", () => {
  test("pás posledních cest a každý sdílený úspěch jako samostatný příspěvek s popiskem", async () => {
    const achievement = (code: string, note: string | null) => ({ ...tripItem(), type: "ACHIEVEMENT" as const, tripId: null, countryCode: null,
      achievementCode: code, trip: null, note });
    social.feed.mockResolvedValue([tripItem(), achievement("first_step", "Konečně!"), achievement("high_five", null)]);
    renderUi(<FriendsPage />);
    expect(await screen.findByRole("navigation", { name: "Nedávné cesty" })).toBeInTheDocument();
    expect(screen.queryByText("Novinky u tvých cest")).toBeNull();
    expect(document.querySelectorAll(".trip-post")).toHaveLength(3);
    expect(document.querySelectorAll(".achievement-post")).toHaveLength(2);
    expect(screen.getByText("Konečně!")).toHaveClass("achievement-note");
  });

  test("po celé stránce nabídne starší příspěvky a dočte je od data posledního", async () => {
    const page = Array.from({ length: 20 }, (_, i) => tripItem({ tripId: 100 + i, date: `2026-11-${String(30 - i).padStart(2, "0")}T10:00:00` }));
    social.feed.mockReset();
    social.feed.mockResolvedValueOnce(page).mockResolvedValueOnce([tripItem({ tripId: 99, date: "2026-10-01T10:00:00" })]);
    renderUi(<FriendsPage />);
    fireEvent.click(await screen.findByRole("button", { name: "Načíst starší" }));
    expect(await screen.findByText("To je všechno – starší příspěvky už nejsou.")).toBeInTheDocument();
    expect(social.feed).toHaveBeenLastCalledWith("token", "FOLLOWING", "2026-11-11T10:00:00");
    expect(document.querySelectorAll(".trip-post")).toHaveLength(21);
  });

  test("kratší první stránka rovnou ukáže konec proudu", async () => {
    social.feed.mockReset();
    social.feed.mockResolvedValue([tripItem()]);
    renderUi(<FriendsPage />);
    expect(await screen.findByText("To je všechno – starší příspěvky už nejsou.")).toBeInTheDocument();
    expect(screen.queryByRole("button", { name: "Načíst starší" })).toBeNull();
  });
});

describe("Moje aktivita", () => {
  test("ukáže, kdo aktivitu vidí, a vlastní příspěvky se štítkem bez lajku a nabídky", async () => {
    const me = { ...ema, id: 1, username: "ja", relation: "NONE" as const };
    social.myActivity.mockResolvedValue({ audience: "FOLLOWERS", followers: 9, items: [
      tripItem({ user: me }),
      { ...tripItem({ user: me }), type: "ACHIEVEMENT", tripId: null, countryCode: null, achievementCode: "first_step", trip: null, note: "Konečně!" },
    ] });
    render(<LanguageProvider><MemoryRouter initialEntries={["/friends?tab=mine"]}><FriendsPage /></MemoryRouter></LanguageProvider>);
    expect(await screen.findByText("Tvoji aktivitu vidí 9 sledujících")).toBeInTheDocument();
    expect(screen.getByRole("link", { name: "Změnit" })).toHaveAttribute("href", "/settings");
    expect(screen.getAllByText("Vidí sledující")).toHaveLength(2);
    expect(screen.queryByRole("button", { name: "Možnosti příspěvku" })).toBeNull();
    expect(screen.getByRole("button", { name: "To se mi líbí" })).toBeDisabled();
    expect(screen.queryByText("veřejné")).toBeNull();
  });
});

describe("Relativní čas a rozsah dat", () => {
  test("formátuje čas příspěvku a dny cesty", () => {
    const now = new Date("2026-11-30T12:00:00");
    expect(timeAgo("2026-11-30T09:00:00", "cs", now)).toBe("před 3 hodinami");
    expect(timeAgo("2026-11-28T12:00:00", "cs", now)).toBe("předevčírem");
    expect(timeAgo("2026-09-01T12:00:00", "cs", now)).toBe("1. září 2026");
    expect(dateRange("2026-10-10", "2026-10-24", "cs")).toMatch(/10.*24.*2026/);
  });
});

describe("Fotky a videa cesty", () => {
  const photo = (id: number, video = false) => ({ id, url: `/f/${id}`, caption: null, createdAt: "2026-01-01T10:00:00", entryId: null, video });

  test("titulní obrázek je první fotka, videa se počítají zvlášť", () => {
    expect(coverPhoto([photo(1, true), photo(2), photo(3)])?.id).toBe(2);
    expect(coverPhoto([photo(1, true)])).toBeNull();
    expect(countMedia([photo(1, true), photo(2), photo(3)])).toEqual({ photos: 2, videos: 1 });
  });

  test("video se rozpozná podle typu i přípony a nad 100 MB se odmítne", async () => {
    expect(isVideoFile(new File(["x"], "clip.bin", { type: "video/mp4" }))).toBe(true);
    expect(isVideoFile(new File(["x"], "IMG_1234.MOV", { type: "" }))).toBe(true);
    expect(isVideoFile(new File(["x"], "photo.jpg", { type: "image/jpeg" }))).toBe(false);
    const small = new File(["x"], "clip.mp4", { type: "video/mp4" });
    expect(await prepareMediaForUpload(small)).toBe(small);
    const big = new File(["x"], "big.mp4", { type: "video/mp4" });
    Object.defineProperty(big, "size", { value: 101 * 1024 * 1024 });
    await expect(prepareMediaForUpload(big)).rejects.toBeInstanceOf(MediaTooLargeError);
  });
});
