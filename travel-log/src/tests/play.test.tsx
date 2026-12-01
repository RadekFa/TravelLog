import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import { pointsFor } from "../utils/quiz";
import ChallengesCard from "../components/ChallengesCard";
import QuizPage from "../pages/QuizPage";

// kolo, jak ho sestaví server
const ROUND = {
  id: 5,
  secondsPerQuestion: 15,
  questions: ['cz', 'sk', 'pl', 'de', 'at', 'hu', 'fr', 'it', 'es', 'pt'].map((isoCode) => ({
    kind: 'flag' as const, isoCode, options: [isoCode, 'jp', 'cn', 'in'],
  })),
};

describe("Kvíz – otázky a body", () => {
  test("body: správná odpověď, bonus za rychlost a za sérii (nejvýš 50)", () => {
    expect(pointsFor(false, 15, 5)).toBe(0);
    expect(pointsFor(true, 15, 1)).toBe(150);
    expect(pointsFor(true, 0, 1)).toBe(100);
    expect(pointsFor(true, 7.5, 3)).toBe(100 + 25 + 20);
    expect(pointsFor(true, 0, 20)).toBe(150);
  });
});

const apiMock = vi.hoisted(() => ({
  quizStats: vi.fn(async () => ({ rounds: 3, perfectRounds: 1, totalCorrect: 24, bestPercent: 100 })),
  startQuiz: vi.fn(),
  answerQuiz: vi.fn(),
  challenges: vi.fn(),
}));
const alertMock = vi.hoisted(() => ({ showAlert: vi.fn() }));
vi.mock('../services/playApi', () => ({ playApi: apiMock }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AlertToastContext', () => ({ useAlertToast: () => alertMock }));
vi.mock('../context/AchievementToastContext', () => ({ useAchievementToast: () => ({ showAchievement: vi.fn() }) }));
vi.mock('../context/FriendsContext', () => ({ useFriends: () => ({ incomingRequests: 0 }) }));

const renderUi = (ui: React.ReactNode) => render(<LanguageProvider><MemoryRouter>{ui}</MemoryRouter></LanguageProvider>);

describe("Kvíz – stránka", () => {
  beforeEach(() => vi.clearAllMocks());

  test("ukáže statistiku, kolo načte ze serveru a zvýrazní správnou odpověď podle jeho vyhodnocení", async () => {
    apiMock.startQuiz.mockResolvedValue(ROUND);
    apiMock.answerQuiz.mockResolvedValue({
      correct: false, correctAnswer: 'cz', timedOut: false, answered: 1, score: 0, total: 10, finished: false, stats: null, newlyUnlocked: [],
    });
    renderUi(<QuizPage />);
    expect(await screen.findByText('odehraných kol')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: /^Vlajky/ }));
    expect(await screen.findByText('Které zemi patří tahle vlajka?')).toBeInTheDocument();
    expect(apiMock.startQuiz).toHaveBeenCalledWith('token', 'FLAGS');
    const options = screen.getAllByRole('button').filter((b) => b.classList.contains('quiz-option'));
    expect(options).toHaveLength(4);
    // odpověď vyhodnotí server: zvolená možnost je chybná, správná se zvýrazní
    fireEvent.click(options[1]);
    await waitFor(() => expect(document.querySelector('.quiz-option.right')).not.toBeNull());
    expect(apiMock.answerQuiz).toHaveBeenCalledTimes(1);
    expect(apiMock.answerQuiz).toHaveBeenCalledWith('token', 5, 0, 'jp');
    expect(document.querySelector('.quiz-option.right')).toHaveTextContent('Česko');
    expect(document.querySelector('.quiz-option.wrong')).toHaveTextContent('Japonsko');
  });

  test("když se kolo nepodaří založit, zůstane výběr režimu s hláškou", async () => {
    apiMock.startQuiz.mockRejectedValue(new Error('HTTP 500'));
    renderUi(<QuizPage />);
    fireEvent.click(await screen.findByRole('button', { name: /^Mix/ }));
    expect(await screen.findByRole('alert')).toHaveTextContent('Kvíz se teď nepodařilo načíst');
    expect(screen.queryByText('Které zemi patří tahle vlajka?')).toBeNull();
  });
});

describe("Výzvy – karta", () => {
  test("týdenní a měsíční výzvy s pokrokem, sérií a oznámením nově splněné výzvy", async () => {
    apiMock.challenges.mockResolvedValue({
      weekly: [
        { code: 'write_entries', period: 'WEEK', target: 3, progress: 2, completed: false, xp: 50 },
        { code: 'play_quiz', period: 'WEEK', target: 3, progress: 3, completed: true, xp: 50 },
        { code: 'add_photos', period: 'WEEK', target: 5, progress: 0, completed: false, xp: 50 },
      ],
      monthly: [
        { code: 'record_trip', period: 'MONTH', target: 1, progress: 0, completed: false, xp: 50 },
        { code: 'new_country', period: 'MONTH', target: 1, progress: 0, completed: false, xp: 50 },
      ],
      weekEnds: '2099-01-04', monthEnds: '2099-01-31', streakWeeks: 3, completedTotal: 7,
      newlyCompleted: ['play_quiz'], newlyUnlocked: [],
    });
    renderUi(<ChallengesCard />);
    expect(await screen.findByText('Napiš 3 zápisky do deníku')).toBeInTheDocument();
    expect(screen.getByText('Tento týden splněno 1 z 3. Za každou výzvu 50 XP.')).toBeInTheDocument();
    expect(screen.getByText('Série 3 týdny')).toBeInTheDocument();
    expect(screen.getByText('2/3')).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /Odehraj 3 kola kvízu/ })).toHaveAttribute('href', '/quiz');
    expect(alertMock.showAlert).toHaveBeenCalledWith('Výzva splněna: Kvízový týden (+50 XP)', 'success');
  });
});
