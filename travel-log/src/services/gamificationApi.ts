// Gamifikace: úroveň přihlášeného uživatele, žebříček přátel a úspěchy.
import { API_URL } from '../config/api';
import type { Person } from './socialApi';

export interface LevelBreakdown {
  countries: number;
  continents: number;
  trips: number;
  achievements: number;
  photos: number;
  entries: number;
  cities: number;
  dreams: number;
  challenges: number;
}

export interface Level {
  xp: number;
  level: number;
  levelStartXp: number;
  nextLevelXp: number;
  rank: string;
  breakdown: LevelBreakdown;
}

export interface LeaderboardEntry {
  person: Person;
  me: boolean;
  xp: number;
  level: number;
  rank: string;
  countries: number;
  continents: number;
}

export interface Achievement {
  code: string;
  type: string;
  unlocked: boolean;
  requirementValue: number;
  currentValue: number;
  earnedAt: string | null;
  holdersPercent: number;
  // sdílení do Aktivity (null = nesdílený)
  sharedAt?: string | null;
  shareNote?: string | null;
}

// bodové hodnoty aktivit (stejné jako GamificationService na backendu)
export const XP_RULES = { countries: 100, continents: 250, trips: 25, achievements: 75, photos: 5, entries: 10, cities: 20, dreams: 50, challenges: 50 } as const;
// strop započítaných fotek a zápisků (MAX_COUNTED_PHOTOS a MAX_COUNTED_ENTRIES na backendu)
export const XP_CAPS: Partial<Record<keyof typeof XP_RULES, number>> = { photos: 100, entries: 200 };

export type Rarity = 'common' | 'rare' | 'epic' | 'legendary';

// vzácnost podle podílu cestovatelů, kteří úspěch mají
export const rarityOf = (holdersPercent: number): Rarity =>
  holdersPercent < 5 ? 'legendary' : holdersPercent < 15 ? 'epic' : holdersPercent < 40 ? 'rare' : 'common';

export type AchievementCategory = 'explorer' | 'regions' | 'journeys' | 'diary' | 'community';

export const categoryOf = (type: string): AchievementCategory => {
  switch (type) {
    case 'CONTINENT_COUNTRIES': return 'regions';
    case 'TRIPS_TOTAL':
    case 'LONGEST_TRIP_DAYS':
    case 'REPEAT_VISITS':
    case 'ROUTES_COMPLETED': return 'journeys';
    case 'DIARY_ENTRIES':
    case 'DIARY_COMPLETE_TRIPS':
    case 'CITIES_VISITED': return 'diary';
    case 'QUIZ_ROUNDS':
    case 'QUIZ_PERFECT':
    case 'QUIZ_CORRECT': return 'explorer';
    case 'CHALLENGES_COMPLETED':
    case 'PACKED_TRIPS':
    case 'EXPENSES_RECORDED':
    case 'EXPENSE_TRIPS':
    case 'WISHLIST_SIZE':
    case 'DREAMS_FULFILLED': return 'journeys';
    case 'PHOTOS_UPLOADED':
    case 'VIDEOS_UPLOADED':
    case 'FRIENDS':
    case 'LIKES_RECEIVED':
    case 'COMMENTS_WRITTEN': return 'community';
    default: return 'explorer';
  }
};

const get = async <T>(token: string | null, path: string): Promise<T> => {
  const response = await fetch(`${API_URL}/api/${path}`, { headers: { 'Authorization': `Bearer ${token}` } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

export const gamificationApi = {
  level: (token: string | null) => get<Level>(token, 'gamification/level'),
  leaderboard: (token: string | null) => get<LeaderboardEntry[]>(token, 'gamification/leaderboard'),
  achievements: (token: string | null) => get<Achievement[]>(token, 'achievements'),
  // sdílení úspěchu do Aktivity s volitelným popiskem; vrací aktuální seznam úspěchů
  share: async (token: string | null, code: string, note: string): Promise<Achievement[]> => {
    const response = await fetch(`${API_URL}/api/achievements/${code}/share`, {
      method: 'PUT',
      headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ note }),
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  },
  unshare: async (token: string | null, code: string): Promise<Achievement[]> => {
    const response = await fetch(`${API_URL}/api/achievements/${code}/share`, {
      method: 'DELETE', headers: { 'Authorization': `Bearer ${token}` },
    });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return response.json();
  },
};
