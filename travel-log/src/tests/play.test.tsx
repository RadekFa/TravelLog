import { render, screen, fireEvent, waitFor } from "@testing-library/react";
import { MemoryRouter } from "react-router-dom";
import { beforeEach, describe, expect, test, vi } from "vitest";
import { LanguageProvider } from "../context/LanguageContext";
import { buildQuestions, pointsFor } from "../utils/quiz";
import ChallengesCard from "../components/ChallengesCard";
import QuizPage from "../pages/QuizPage";

// deterministický generátor náhodných čísel pro opakovatelné testy
const seeded = (seed: number) => () => {
  seed = (seed * 16807) % 2147483647;
  return (seed - 1) / 2147483646;
};

const COUNTRIES = [
  ...['cz', 'sk', 'pl', 'de', 'at', 'hu', 'fr', 'it', 'es', 'pt', 'nl', 'be'].map((isoCode) => ({ isoCode, continent: 'EU' })),
  ...['jp', 'cn', 'in', 'th'].map((isoCode) => ({ isoCode, continent: 'AS' })),
];

describe("Kvíz – otázky a body", () => {
  test("kolo má různé státy, čtyři možnosti se správnou odpovědí a chybné ze stejného kontinentu", () => {
    const questions = buildQuestions(COUNTRIES, 'FLAGS', 10, seeded(42));
    expect(questions).toHaveLength(10);
    expect(new Set(questions.map((q) => q.isoCode)).size).toBe(10);
    for (const q of questions) {
      expect(q.kind).toBe('flag');
      expect(q.options).toHaveLength(4);
      expect(new Set(q.options).size).toBe(4);
      expect(q.options).toContain(q.isoCode);
      const continent = COUNTRIES.find((c) => c.isoCode === q.isoCode)!.continent;
      // Evropa má dost států, takže chybné možnosti jsou všechny evropské
      if (continent === 'EU') expect(q.options.every((o) => COUNTRIES.find((c) => c.isoCode === o)!.continent === 'EU')).toBe(true);
    }
    expect(buildQuestions(COUNTRIES, 'CAPITALS', 10, seeded(7)).every((q) => q.kind !== 'flag')).toBe(true);
  });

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
  saveQuiz: vi.fn(),
  challenges: vi.fn(),
}));
const alertMock = vi.hoisted(() => ({ showAlert: vi.fn() }));
vi.mock('../services/playApi', () => ({ playApi: apiMock }));
vi.mock('../services/countriesCache', () => ({ loadCountries: vi.fn(async () => COUNTRIES.map((c) => ({ ...c, currencyCode: 'EUR' }))) }));
vi.mock('../context/AuthContext', () => ({ useAuth: () => ({ token: 'token' }) }));
vi.mock('../context/SettingsContext', () => ({ useSettings: () => ({ settings: { language: 'cs' } }) }));
vi.mock('../context/AlertToastContext', () => ({ useAlertToast: () => alertMock }));
vi.mock('../context/AchievementToastContext', () => ({ useAchievementToast: () => ({ showAchievement: vi.fn() }) }));
vi.mock('../context/FriendsContext', () => ({ useFriends: () => ({ incomingRequests: 0 }) }));

const renderUi = (ui: React.ReactNode) => render(<LanguageProvider><MemoryRouter>{ui}</MemoryRouter></LanguageProvider>);

describe("Kvíz – stránka", () => {
  beforeEach(() => vi.clearAllMocks());

  test("ukáže statistiku a po výběru režimu první otázku se čtyřmi možnostmi a zpětnou vazbou", async () => {
    renderUi(<QuizPage />);
    expect(await screen.findByText('odehraných kol')).toBeInTheDocument();
    const flags = screen.getByRole('button', { name: /^Vlajky/ });
    await waitFor(() => expect(flags).toBeEnabled());
    fireEvent.click(flags);
    expect(screen.getByText('Které zemi patří tahle vlajka?')).toBeInTheDocument();
    const options = screen.getAllByRole('button').filter((b) => b.classList.contains('quiz-option'));
    expect(options).toHaveLength(4);
    fireEvent.click(options[0]);
    // po odpovědi se správná možnost zvýrazní a ostatní ztlumí
    expect(document.querySelector('.quiz-option.right')).not.toBeNull();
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
