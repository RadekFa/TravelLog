import type { ChatMessage, Conversation } from '../services/messagesApi';
import type { Person } from '../services/socialApi';
import { matchesSearch } from './search';

type Translate = (key: string, params?: Record<string, string | number>) => string;

export const personName = (person: Person) => person.fullName || person.username;

// osobní konverzace se jmenuje podle druhého účastníka, skupina vlastním názvem
export const conversationTitle = (conversation: Conversation, t: Translate): string => {
  if (conversation.type === 'GROUP') return conversation.name || t('messages.group_fallback');
  const other = conversation.members[0]?.person;
  return other ? personName(other) : t('messages.nobody');
};

// druhý účastník osobní konverzace (u skupiny null)
export const directPartner = (conversation: Conversation): Person | null =>
  conversation.type === 'DIRECT' ? conversation.members[0]?.person ?? null : null;

const isoDay = (date: Date) =>
  `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;

// zprávy seskupené po dnech (v místním čase) pro oddělovače „Dnes“, „Včera“, datum
export const groupByDay = (messages: ChatMessage[]): { day: string; items: ChatMessage[] }[] => {
  const groups: { day: string; items: ChatMessage[] }[] = [];
  for (const message of messages) {
    const day = isoDay(new Date(message.createdAt));
    const last = groups[groups.length - 1];
    if (last && last.day === day) last.items.push(message);
    else groups.push({ day, items: [message] });
  }
  return groups;
};

export const dayLabel = (day: string, lang: string, now: Date = new Date()): string => {
  const [y, m, d] = day.split('-').map(Number);
  const date = new Date(y, m - 1, d);
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const diff = Math.round((today.getTime() - date.getTime()) / 86_400_000);
  if (diff === 0 || diff === 1) {
    const label = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' }).format(-diff, 'day');
    return label.charAt(0).toUpperCase() + label.slice(1);
  }
  return date.toLocaleDateString(lang, { weekday: diff < 7 ? 'long' : undefined, day: 'numeric', month: 'long',
    year: date.getFullYear() === now.getFullYear() ? undefined : 'numeric' });
};

export const clockTime = (iso: string, lang: string) =>
  new Date(iso).toLocaleTimeString(lang, { hour: '2-digit', minute: '2-digit' });

// čas v seznamu konverzací: dnes hodiny, letos datum, jinak i rok
export const listTime = (iso: string, lang: string, now: Date = new Date()): string => {
  const date = new Date(iso);
  if (isoDay(date) === isoDay(now)) return clockTime(iso, lang);
  return date.toLocaleDateString(lang, { day: 'numeric', month: 'numeric',
    year: date.getFullYear() === now.getFullYear() ? undefined : '2-digit' });
};

// náhled poslední zprávy v seznamu konverzací
export const previewText = (message: ChatMessage, conversation: Conversation, meId: number, t: Translate): string => {
  const content = message.body
    ?? (message.imageUrls.length > 1 ? t('messages.preview_photos', { count: message.imageUrls.length })
      : message.imageUrls.length === 1 ? t('messages.preview_photo')
      : message.trip ? t('messages.preview_trip', { country: t(`countries.${message.trip.countryCode}`) })
        : t('messages.preview_trip_hidden'));
  if (message.senderId === meId) return t('messages.preview_me', { text: content });
  if (conversation.type === 'GROUP') {
    const sender = conversation.members.find((m) => m.person.id === message.senderId)?.person;
    if (sender) return `${sender.username}: ${content}`;
  }
  return content;
};

// nové zprávy připojí bez duplicit (stejná zpráva může přijít z odpovědi serveru i přes WebSocket)
export const mergeMessages = (current: ChatMessage[], incoming: ChatMessage[]): ChatMessage[] => {
  const byId = new Map(current.map((m) => [m.id, m]));
  incoming.forEach((m) => byId.set(m.id, m));
  return [...byId.values()].sort((a, b) => a.id - b.id);
};

// moje poslední zpráva a jestli ji druhý (v osobní konverzaci) už přečetl
export const lastSeenState = (messages: ChatMessage[], conversation: Conversation, meId: number):
  { messageId: number; seen: boolean } | null => {
  const last = messages[messages.length - 1];
  if (!last || last.senderId !== meId || conversation.type !== 'DIRECT') return null;
  const partner = conversation.members[0];
  return { messageId: last.id, seen: !!partner && (partner.lastReadId ?? 0) >= last.id };
};

// hledání v seznamu konverzací: název, jména a přezdívky účastníků a text poslední zprávy
export const conversationMatches = (conversation: Conversation, query: string, t: Translate): boolean =>
  matchesSearch(query, [
    conversationTitle(conversation, t),
    ...conversation.members.flatMap(({ person }) => [person.fullName, person.username]),
    conversation.lastMessage?.body,
  ]);
