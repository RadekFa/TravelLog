// Hravé funkce: zeměpisný kvíz a týdenní/měsíční výzvy.
import { API_URL } from '../config/api';
import type { UnlockedAchievement } from '../context/TripContext';

export type QuizMode = 'FLAGS' | 'CAPITALS' | 'MIXED';

export interface QuizStats {
  rounds: number;
  perfectRounds: number;
  totalCorrect: number;
  bestPercent: number;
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
  saveQuiz: (token: string | null, mode: QuizMode, score: number, total: number) =>
    request<{ stats: QuizStats; newlyUnlocked: UnlockedAchievement[] }>(token, 'quiz/results', {
      method: 'POST', body: JSON.stringify({ mode, score, total }),
    }),
  challenges: (token: string | null) => request<ChallengeOverview>(token, 'challenges'),
};
