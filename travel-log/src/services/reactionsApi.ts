// Reakce na cesty: lajky a komentáře.
import { API_URL } from '../config/api';
import type { UnlockedAchievement } from '../context/TripContext';
import type { Person } from './socialApi';

export interface TripComment {
  id: number;
  author: Person;
  text: string;
  createdAt: string;
  canDelete: boolean;
  canEdit?: boolean;  // jen autor
  edited?: boolean;   // komentář byl upravený
  parentId?: number | null; // odpověď na komentář (vlákno do jedné úrovně)
  replyTo?: string | null;  // komu odpověď míří (uživatelské jméno)
  replyToId?: number | null;
  likes?: number;
  likedByMe?: boolean;
  mentions?: Mention[]; // kdo je v textu označený (@jméno)
}

// označený uživatel v komentáři
export interface Mention {
  id: number;
  username: string;
}

export interface TripReactions {
  likes: number;
  likedByMe: boolean;
  mine: boolean;          // cesta patří přihlášenému uživateli (nemůže ji lajkovat)
  likers: Person[];       // nejnovější lajkující
  comments: TripComment[];
  newlyUnlocked: UnlockedAchievement[];
}

// stejný limit hlídá backend (TripReactionsDto.CommentRequest)
export const COMMENT_MAX_LENGTH = 500;

const request = async (token: string | null, path: string, init: RequestInit = {}): Promise<TripReactions> => {
  const response = await fetch(`${API_URL}/api/trips/${path}`, {
    ...init,
    headers: { Authorization: `Bearer ${token}`, ...init.headers },
  });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

// návrh pro označení: osoba a zda cestu vidí (jen ta dostane upozornění)
export interface MentionCandidate {
  person: Person;
  canSee: boolean;
}

// koho jde v komentáři označit: bez textu lidé z okolí cesty, s textem kdokoli z cestovatelů
const loadCandidates = async (token: string | null, tripId: number, query = ''): Promise<MentionCandidate[]> => {
  const response = await fetch(`${API_URL}/api/trips/${tripId}/mention-candidates?q=${encodeURIComponent(query)}`,
    { headers: { Authorization: `Bearer ${token}` } });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};

export const reactionsApi = {
  mentionCandidates: loadCandidates,
  get: (token: string | null, tripId: number) => request(token, `${tripId}/reactions`),
  like: (token: string | null, tripId: number) => request(token, `${tripId}/like`, { method: 'PUT' }),
  unlike: (token: string | null, tripId: number) => request(token, `${tripId}/like`, { method: 'DELETE' }),
  // parentId: odpověď na komentář
  comment: (token: string | null, tripId: number, text: string, parentId?: number) => request(token, `${tripId}/comments`, {
    method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text, parentId: parentId ?? null }),
  }),
  likeComment: (token: string | null, tripId: number, commentId: number) =>
    request(token, `${tripId}/comments/${commentId}/like`, { method: 'PUT' }),
  unlikeComment: (token: string | null, tripId: number, commentId: number) =>
    request(token, `${tripId}/comments/${commentId}/like`, { method: 'DELETE' }),
  editComment: (token: string | null, tripId: number, commentId: number, text: string) =>
    request(token, `${tripId}/comments/${commentId}`, {
      method: 'PUT', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ text }),
    }),
  deleteComment: (token: string | null, tripId: number, commentId: number) =>
    request(token, `${tripId}/comments/${commentId}`, { method: 'DELETE' }),
};
