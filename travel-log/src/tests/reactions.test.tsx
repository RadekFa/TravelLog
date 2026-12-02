import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import TripReactions from "../components/TripReactions";
import type { TripReactions as Reactions } from "../services/reactionsApi";

const person = (id: number, username: string) => ({ id, username, fullName: username, avatarUrl: null, relation: 'FRIEND' as const, followsMe: 'NONE' as const });

const reactions = (overrides: Partial<Reactions> = {}): Reactions => ({
  likes: 2, likedByMe: false, mine: false, likers: [person(2, 'ema'), person(3, 'ota')],
  comments: [{ id: 7, author: person(2, 'ema'), text: 'Krásné fjordy!', createdAt: '2026-11-20T10:00:00', canDelete: false }],
  newlyUnlocked: [], ...overrides,
});

const apiMock = vi.hoisted(() => ({ get: vi.fn(), like: vi.fn(), unlike: vi.fn(), comment: vi.fn(), deleteComment: vi.fn() }));
const toastMock = vi.hoisted(() => ({ showAchievement: vi.fn() }));

vi.mock('../services/reactionsApi', () => ({ reactionsApi: apiMock, COMMENT_MAX_LENGTH: 500 }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/AchievementToastContext', () => ({ useAchievementToast: () => toastMock }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));

const renderReactions = (props: Partial<React.ComponentProps<typeof TripReactions>> = {}) =>
  render(<LanguageProvider><MemoryRouter><TripReactions tripId={5} initialLikes={2} initialComments={1} {...props} /></MemoryRouter></LanguageProvider>);

describe("Reakce na cesty", () => {
  beforeEach(() => vi.clearAllMocks());

  test("ve feedu ukáže počty z feedu a vlákno načte až po rozbalení", async () => {
    apiMock.get.mockResolvedValue(reactions());
    renderReactions();
    expect(screen.getByRole('button', { name: 'To se mi líbí' })).toHaveTextContent('2');
    expect(apiMock.get).not.toHaveBeenCalled();

    fireEvent.click(screen.getByRole('button', { name: 'Komentáře' }));
    expect(await screen.findByText('Krásné fjordy!')).toBeInTheDocument();
    expect(screen.getByText('Líbí se uživateli ema a 1 dalšímu')).toBeInTheDocument();
  });

  test("lajk a komentář aktualizují stav a získaný úspěch se oznámí", async () => {
    apiMock.like.mockResolvedValue(reactions({ likes: 3, likedByMe: true }));
    apiMock.get.mockResolvedValue(reactions());
    apiMock.comment.mockResolvedValue(reactions({
      comments: [...reactions().comments, { id: 8, author: person(1, 'ja'), text: 'Taky tam chci!', createdAt: '2026-11-28T10:00:00', canDelete: true }],
      newlyUnlocked: [{ code: 'good_friend', type: 'COMMENTS_WRITTEN', requirementValue: 10, currentValue: 10, earnedAt: '2026-11-28T10:00:00' }],
    }));
    renderReactions();

    fireEvent.click(screen.getByRole('button', { name: 'To se mi líbí' }));
    await waitFor(() => expect(screen.getByRole('button', { name: 'Zrušit lajk' })).toHaveTextContent('3'));

    fireEvent.click(screen.getByRole('button', { name: 'Komentáře' }));
    fireEvent.change(await screen.findByPlaceholderText('Napiš komentář…'), { target: { value: 'Taky tam chci!' } });
    fireEvent.click(screen.getByRole('button', { name: 'Odeslat komentář' }));

    expect(await screen.findByText('Taky tam chci!')).toBeInTheDocument();
    expect(apiMock.comment).toHaveBeenCalledWith('token', 5, 'Taky tam chci!', undefined);
    expect(toastMock.showAchievement).toHaveBeenCalledWith(expect.objectContaining({ code: 'good_friend' }));
    // každý komentář má v bublině nabídku „⋯“ (vlastní: upravit a smazat, cizí: nahlásit)
    expect(screen.getAllByRole('button', { name: 'Další možnosti' }).length).toBeGreaterThan(0);
  });

  test("vlastník v detailu cesty nevidí tlačítko lajku a dostane výzvu k odpovědi", async () => {
    apiMock.get.mockResolvedValue(reactions({ mine: true, comments: [] , likes: 1, likers: [person(2, 'ema')] }));
    renderReactions({ variant: 'full' });
    expect(await screen.findByText(/Až přátelé uvidí cestu/)).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'To se mi líbí' })).toBeNull();
    expect(screen.getByText('Líbí se uživateli ema')).toBeInTheDocument();
    expect(screen.getByPlaceholderText('Odpověz přátelům…')).toBeInTheDocument();
  });
});
