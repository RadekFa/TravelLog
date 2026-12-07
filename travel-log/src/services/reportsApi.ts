// Nahlášení nevhodného obsahu a fronta nahlášeného obsahu pro administrátora.
import { API_URL } from '../config/api';

export type ReportTargetType = 'TRIP' | 'COMMENT' | 'MESSAGE';
export const REPORT_REASONS = ['SPAM', 'OFFENSIVE', 'INAPPROPRIATE', 'PRIVACY', 'OTHER'] as const;
export type ReportReason = typeof REPORT_REASONS[number];
export type ReportAction = 'KEEP' | 'REMOVE' | 'BLOCK_USER';
export type ReportResolution = 'KEPT' | 'REMOVED' | 'BLOCKED';
export const REPORT_DETAIL_MAX = 500;

export interface ReportedItem {
  targetType: ReportTargetType;
  targetId: number;
  // u soukromé zprávy cesta chybí
  tripId: number | null;
  countryCode: string | null;
  owner: { id: number; username: string };
  ownerBlocked: boolean;
  // autora jde zablokovat (není administrátor ani už zablokovaný)
  canBlock: boolean;
  exists: boolean;
  text: string | null;
  photos: { id: number; url: string; video: boolean }[];
  reports: number;
  reasons: Partial<Record<ReportReason, number>>;
  details: string[];
  firstReportedAt: string;
  lastReportedAt: string;
  resolution: ReportResolution | null;
  resolvedAt: string | null;
  resolvedBy: string | null;
}

const call = async <T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${API_URL}/api/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.status === 204 ? (undefined as T) : response.json();
};

export const reportsApi = {
  report: (token: string | null, targetType: ReportTargetType, targetId: number, reason: ReportReason, detail: string) =>
    call<void>(token, 'reports', { method: 'POST', body: JSON.stringify({ targetType, targetId, reason, detail }) }),
  list: (token: string | null, resolved: boolean) => call<ReportedItem[]>(token, `admin/reports?resolved=${resolved}`),
  count: (token: string | null) => call<{ open: number }>(token, 'admin/reports/count'),
  resolve: (token: string | null, targetType: ReportTargetType, targetId: number, action: ReportAction) =>
    call<void>(token, `admin/reports/${targetType}/${targetId}/resolve`, { method: 'POST', body: JSON.stringify({ action }) }),
};
