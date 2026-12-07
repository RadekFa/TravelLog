// Upozornění přihlášeného uživatele (zvoneček v horní liště).
import { API_URL } from '../config/api';
import type { Person } from './socialApi';

export type NotificationType = 'TRIP_LIKE' | 'TRIP_COMMENT' | 'COMMENT_REPLY' | 'COMMENT_LIKE' | 'COMMENT_MENTION' | 'FOLLOW_REQUEST' | 'NEW_FOLLOWER' | 'FOLLOW_ACCEPTED'
  | 'TRIP_COMPANION' | 'MODERATION_COMMENT' | 'MODERATION_NOTE' | 'MODERATION_MESSAGE';

export interface AppNotification {
  type: NotificationType;
  // u zásahu moderátora null (jméno administrátora se neukazuje)
  actor: Person | null;
  date: string;
  tripId: number | null;
  countryCode: string | null;
  text: string | null;
  requestId: number | null;
  unread: boolean;
}

export interface NotificationOverview {
  unread: number;
  items: AppNotification[];
}

export const notificationsApi = {
  async get(token: string | null): Promise<NotificationOverview> {
    const res = await fetch(`${API_URL}/api/notifications`, { headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    return res.json();
  },
  async markSeen(token: string | null): Promise<void> {
    const res = await fetch(`${API_URL}/api/notifications/seen`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
  },
};
