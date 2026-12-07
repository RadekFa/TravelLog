// Odměny: cestovatelské míle, denní odměna, kolo štěstí, denní úkoly a obchod.
import { API_URL } from '../config/api';
import { timeZoneHeader } from '../utils/date';

export interface RewardQuest {
  code: string;
  target: number;
  progress: number;
  completed: boolean;
  claimed: boolean;
  reward: number;
}

export interface RewardPurchase {
  id: number;
  code: string;
  voucherCode: string;
  createdAt: string;
  validUntil: string;
}

export interface RewardsOverview {
  balance: number;
  checkin: { claimedToday: boolean; streak: number; day: number; rewards: number[] };
  wheel: { spinsLeft: number; segments: number[] };
  quests: RewardQuest[];
  questBonus: { reward: number; available: boolean; claimed: boolean };
  shop: { code: string; cost: number; kind: 'VOUCHER' | 'SPIN' }[];
  purchases: RewardPurchase[];
  claimable: boolean;
}

export interface SpinResult {
  segment: number;
  amount: number;
  overview: RewardsOverview;
}

// po každé změně dá stránka vědět štítku mílí v horní liště
export const REWARDS_CHANGED = 'travellog:rewards-changed';
export const notifyRewardsChanged = () => window.dispatchEvent(new Event(REWARDS_CHANGED));

const call = async <T>(token: string | null, path: string, method: 'GET' | 'POST' = 'GET'): Promise<T> => {
  const res = await fetch(`${API_URL}/api/rewards${path}`, { method, headers: { Authorization: `Bearer ${token}`, ...timeZoneHeader() } });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return res.json();
};

export const rewardsApi = {
  overview: (token: string | null) => call<RewardsOverview>(token, ''),
  checkin: (token: string | null) => call<RewardsOverview>(token, '/checkin', 'POST'),
  spin: (token: string | null) => call<SpinResult>(token, '/wheel/spin', 'POST'),
  claimQuest: (token: string | null, code: string) => call<RewardsOverview>(token, `/quests/${code}/claim`, 'POST'),
  claimBonus: (token: string | null) => call<RewardsOverview>(token, '/quests/bonus/claim', 'POST'),
  buy: (token: string | null, code: string) => call<RewardsOverview>(token, `/shop/${code}/buy`, 'POST'),
};
