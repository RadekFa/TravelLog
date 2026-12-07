// Hravé funkce: zeměpisný kvíz a týdenní/měsíční výzvy.
import { API_URL } from '../config/api';
import type { UnlockedAchievement } from '../context/TripContext';
import type { QuizQuestion } from '../utils/quiz';
import { timeZoneHeader } from '../utils/date';

export type QuizMode = 'FLAGS' | 'CAPITALS' | 'MIXED';

export interface QuizStats {
  rounds: number;
  perfectRounds: number;
  totalCorrect: number;
  bestPercent: number;
}

// kolo kvízu sestavené serverem
export interface QuizRound {
  id: number;
  secondsPerQuestion: number;
  questions: QuizQuestion[];
}

// vyhodnocení odpovědi serverem; po poslední otázce i statistika a nově získané úspěchy
export interface QuizAnswerResult {
  correct: boolean;
  correctOption: number;  // pořadí správné možnosti
  answer: string;         // stát, na který se otázka ptala (ISO kód)
  timedOut: boolean;
  answered: number;
  score: number;
  total: number;
  finished: boolean;
  stats: QuizStats | null;
  newlyUnlocked: UnlockedAchievement[];
}

export interface ChallengeItem {
  code: string;
  period: 'WEEK' | 'MONTH';
  target: number;
  progress: number;
  completed: boolean;
  xp: number;
}

export interface ChallengeOverview {
  weekly: ChallengeItem[];
  monthly: ChallengeItem[];
  weekEnds: string;
  monthEnds: string;
  streakWeeks: number;
  completedTotal: number;
  newlyCompleted: string[];
  newlyUnlocked: UnlockedAchievement[];
}

const request = async <T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${API_URL}/api/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

export const playApi = {
  quizStats: (token: string | null) => request<QuizStats>(token, 'quiz/stats'),
  // lang = jazyk aplikace pro názvy hlavních měst, které posílá server
  startQuiz: (token: string | null, mode: QuizMode, lang: string) =>
    request<QuizRound>(token, 'quiz/rounds', { method: 'POST', body: JSON.stringify({ mode, lang }) }),
  // option = pořadí zvolené možnosti, null = vypršel čas
  answerQuiz: (token: string | null, roundId: number, index: number, option: number | null) =>
    request<QuizAnswerResult>(token, `quiz/rounds/${roundId}/answers`, {
      method: 'POST', body: JSON.stringify({ index, option }),
    }),
  // vlajka k otázce kola jako adresa obrázku v paměti prohlížeče (adresa souboru by stát prozradila)
  quizFlag: async (token: string | null, roundId: number, index: number): Promise<string> => {
    const response = await fetch(`${API_URL}/api/quiz/rounds/${roundId}/flags/${index}`, {
      headers: { Authorization: `Bearer ${token}` },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return URL.createObjectURL(await response.blob());
  },
  challenges: (token: string | null) => request<ChallengeOverview>(token, 'challenges', { headers: timeZoneHeader() }),
};
