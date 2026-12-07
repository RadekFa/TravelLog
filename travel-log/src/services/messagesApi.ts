import { API_URL } from '../config/api';
import type { Person } from './socialApi';

export type ConversationType = 'DIRECT' | 'GROUP';
export type MemberStatus = 'ACTIVE' | 'REQUEST';

// sdílená cesta ve zprávě (null, když ji příjemce kvůli soukromí nesmí vidět – pak tripUnavailable)
export interface TripPreview {
  id: number;
  countryCode: string;
  arrivalDate: string;
  departureDate: string;
  coverUrl: string | null;
  owner: Person;
}

// citovaná zpráva v odpovědi (jen náhled; smazaná citace má deleted = true a žádný obsah)
export interface ReplyPreview {
  id: number;
  senderId: number;
  body: string | null;
  imageCount: number;
  trip: boolean;
  deleted: boolean;
}

// kód reakce (HEART, LAUGH…) – emoji k němu drží frontend (viz REACTIONS v utils/chat)
export interface MessageReaction {
  userId: number;
  reaction: string;
}

export interface ChatMessage {
  id: number;
  conversationId: number;
  senderId: number;
  body: string | null;
  // album obrázků v pořadí výběru (prázdné, když zpráva obrázky nemá)
  imageUrls: string[];
  trip: TripPreview | null;
  tripUnavailable: boolean;
  replyTo: ReplyPreview | null;
  reactions: MessageReaction[];
  // smazaná zpráva zůstane v konverzaci jako zástupná bez obsahu
  deleted: boolean;
  createdAt: string;
}

export interface ConversationMember {
  person: Person;
  status: MemberStatus;
  lastReadId: number | null;
}

/*
konverzace z mého pohledu: status = můj stav (REQUEST = žádost, kterou mám přijmout),
pending = druhý ještě nepřijal moji žádost, members = ostatní účastníci (beze mě)
*/
export interface Conversation {
  id: number;
  type: ConversationType;
  name: string | null;
  createdById: number | null;
  status: MemberStatus;
  pending: boolean;
  canSend: boolean;
  members: ConversationMember[];
  lastMessage: ChatMessage | null;
  unread: number;
  myLastReadId: number | null;
}

export interface MessagesPage {
  items: ChatMessage[];
  hasMore: boolean;
}

export interface UnreadCounts {
  messages: number;
  requests: number;
}

// událost z WebSocketu (viz ChatEvent na backendu)
export type ChatEvent =
  | { type: 'MESSAGE'; conversationId: number; message: ChatMessage; userId: number }
  // změna existující zprávy (reakce, smazání)
  | { type: 'UPDATED'; conversationId: number; message: ChatMessage }
  | { type: 'READ'; conversationId: number; userId: number; lastReadId: number }
  | { type: 'TYPING'; conversationId: number; userId: number }
  | { type: 'CONVERSATION' | 'REMOVED'; conversationId: number };

export interface OutgoingMessage {
  body?: string;
  images?: Blob[];
  tripId?: number | null;
  replyToId?: number | null;
}

const request = async <T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> => {
  const isForm = init.body instanceof FormData;
  const response = await fetch(`${API_URL}/api/conversations${path}`, {
    ...init,
    // u formuláře hlavičku Content-Type doplní prohlížeč i s hranicí částí
    headers: { 'Authorization': `Bearer ${token}`, ...(isForm ? {} : { 'Content-Type': 'application/json' }), ...init.headers },
  });
  if (!response.ok) {
    let message = `HTTP ${response.status}`;
    try {
      const body = await response.json();
      if (typeof body.message === 'string') message = body.message;
    } catch {
      // odpověď bez těla
    }
    throw new Error(message);
  }
  return response.status === 204 ? (undefined as T) : response.json();
};

export const messagesApi = {
  list: (token: string | null) => request<Conversation[]>(token, ''),
  unread: (token: string | null) => request<UnreadCounts>(token, '/unread'),
  get: (token: string | null, id: number) => request<Conversation>(token, `/${id}`),
  openDirect: (token: string | null, userId: number) => request<Conversation>(token, `/direct/${userId}`, { method: 'POST' }),
  createGroup: (token: string | null, name: string, memberIds: number[]) =>
    request<Conversation>(token, '/groups', { method: 'POST', body: JSON.stringify({ name, memberIds }) }),
  addMembers: (token: string | null, id: number, memberIds: number[]) =>
    request<Conversation>(token, `/${id}/members`, { method: 'POST', body: JSON.stringify({ memberIds }) }),
  rename: (token: string | null, id: number, name: string) =>
    request<Conversation>(token, `/${id}/name`, { method: 'PUT', body: JSON.stringify({ name }) }),
  leave: (token: string | null, id: number) => request<void>(token, `/${id}/members/me`, { method: 'DELETE' }),
  accept: (token: string | null, id: number) => request<Conversation>(token, `/${id}/accept`, { method: 'POST' }),
  decline: (token: string | null, id: number) => request<void>(token, `/${id}/decline`, { method: 'POST' }),
  // zprávy od nejstarší; before = id zprávy, před kterou se dočítají starší
  messages: (token: string | null, id: number, before?: number) =>
    request<MessagesPage>(token, `/${id}/messages${before ? `?before=${before}` : ''}`),
  send: (token: string | null, id: number, message: OutgoingMessage) => {
    const form = new FormData();
    if (message.body?.trim()) form.append('body', message.body);
    message.images?.forEach((image, i) => form.append('images', image, `image-${i + 1}.jpg`));
    if (message.tripId) form.append('tripId', String(message.tripId));
    const query = message.replyToId ? `?replyToId=${message.replyToId}` : '';
    return request<ChatMessage>(token, `/${id}/messages${query}`, { method: 'POST', body: form });
  },
  // jedna reakce na člověka: nová přepíše předchozí
  react: (token: string | null, id: number, messageId: number, reaction: string) =>
    request<ChatMessage>(token, `/${id}/messages/${messageId}/reaction`, { method: 'PUT', body: JSON.stringify({ reaction }) }),
  unreact: (token: string | null, id: number, messageId: number) =>
    request<ChatMessage>(token, `/${id}/messages/${messageId}/reaction`, { method: 'DELETE' }),
  deleteMessage: (token: string | null, id: number, messageId: number) =>
    request<void>(token, `/${id}/messages/${messageId}`, { method: 'DELETE' }),
  markRead: (token: string | null, id: number, messageId: number) =>
    request<void>(token, `/${id}/read`, { method: 'POST', body: JSON.stringify({ messageId }) }),
};

// adresa WebSocketu odvozená z adresy API (http → ws, https → wss)
export const chatSocketUrl = () => API_URL.replace(/^http/, 'ws') + '/ws';
