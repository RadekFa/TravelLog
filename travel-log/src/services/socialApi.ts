// Volání API sociálního modulu (přátelé, žádosti, profily, aktivita).
// Chyby vyhazuje se zprávou ze serveru, aby je stránka mohla zobrazit.
import { API_URL } from '../config/api';
import type { Trip } from '../context/TripContext';
import type { RecapSummary } from './recapApi';

export type Relation = 'NONE' | 'FRIEND' | 'REQUEST_SENT' | 'REQUEST_RECEIVED' | 'BLOCKED';
export type ProfileVisibility = 'PUBLIC' | 'FRIENDS' | 'PRIVATE';
// komu se zobrazuje moje aktivita; všem jen s veřejným profilem
export type ActivityAudience = 'ONLY_ME' | 'FRIENDS' | 'EVERYONE';
// rozsah přehledu Aktivita: jen přátelé, nebo i cestovatelé sdílející se všemi
export type FeedScope = 'FRIENDS' | 'ALL';

// jiný cestovatel z pohledu přihlášeného uživatele (bez e-mailu)
export interface Person {
  id: number;
  username: string;
  fullName: string | null;
  avatarUrl: string | null;
  relation: Relation;
  requestId: number | null;
}

export interface FriendRequest {
  id: number;
  user: Person;
  createdAt: string;
}

export interface FriendRequests {
  incoming: FriendRequest[];
  outgoing: FriendRequest[];
}

// profil cestovatele; při visible = false obsahuje jen základní údaje
export interface Profile {
  user: Person;
  visible: boolean;
  registrationYear: number | null;
  trips: Trip[] | null;
  achievements: { code: string; earnedAt: string }[] | null;
  followers: number;
  following: number;
}

// sledující (včetně přátel), sledovaní (včetně přátel) a přátelé = vzájemné sledování
export interface FollowCounts {
  followers: number;
  following: number;
  friends: number;
}

// položka aktivity: cesta nebo úspěch přítele, nebo reakce jiného uživatele na moji cestu (LIKE, COMMENT)
export interface FeedItem {
  type: 'TRIP' | 'ACHIEVEMENT' | 'RECAP';
  user: Person;
  date: string;
  tripId: number | null;
  countryCode: string | null;
  achievementCode: string | null;
  likes?: number;
  comments?: number;
  likedByMe?: boolean;
  // jen u cesty: samotná cesta, první lajkující a poslední komentáře pro náhled příspěvku
  trip?: Trip | null;
  likers?: Person[];
  latestComments?: CommentPreview[];
  // u sdíleného úspěchu a shrnutí roku popisek autora
  note?: string | null;
  // u sdíleného Roku v cestování jeho čísla
  recap?: RecapSummary | null;
}

// cesta jiného cestovatele s autorem (detail cesty jen pro čtení)
export interface TripView {
  owner: Person;
  trip: Trip;
}

// moje aktivita: vlastní příspěvky, vyhodnocené publikum a počet přátel
export interface MyActivity {
  audience: ActivityAudience;
  friends: number;
  items: FeedItem[];
}

// komentář v náhledu příspěvku (celé vlákno se načítá přes reactionsApi)
export interface CommentPreview {
  id?: number;
  mentions?: { id: number; username: string }[];
  author: Person;
  text: string;
  createdAt: string;
  edited?: boolean;
  canEdit?: boolean;
  canDelete?: boolean;
  likes?: number;
  likedByMe?: boolean;
  replies?: number;   // počet odpovědí (v náhledu nejsou)
}

const request = async <T>(token: string | null, path: string, init: RequestInit = {}): Promise<T> => {
  const response = await fetch(`${API_URL}/api/${path}`, {
    ...init,
    headers: { 'Authorization': `Bearer ${token}`, 'Content-Type': 'application/json', ...init.headers }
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

export const socialApi = {
  friends: (token: string | null) => request<Person[]>(token, 'friends'),
  // po stránkách: before = datum posledního načteného příspěvku (bez něj první stránka)
  feed: (token: string | null, scope: FeedScope = 'FRIENDS', before?: string) =>
    request<FeedItem[]>(token, `friends/feed?scope=${scope}${before ? `&before=${encodeURIComponent(before)}` : ''}`),
  // vlastní příspěvky a komu se zobrazují
  myActivity: (token: string | null, before?: string) =>
    request<MyActivity>(token, `friends/feed/mine${before ? `?before=${encodeURIComponent(before)}` : ''}`),
  requests: (token: string | null) => request<FriendRequests>(token, 'friends/requests'),
  incomingCount: (token: string | null) => request<{ incoming: number }>(token, 'friends/requests/count'),
  sendRequest: (token: string | null, userId: number) =>
    request<Person>(token, 'friends/requests', { method: 'POST', body: JSON.stringify({ userId }) }),
  acceptRequest: (token: string | null, requestId: number) =>
    request<Person>(token, `friends/requests/${requestId}/accept`, { method: 'POST' }),
  deleteRequest: (token: string | null, requestId: number) =>
    request<void>(token, `friends/requests/${requestId}`, { method: 'DELETE' }),
  // přestat sledovat (u přátel dál sleduje druhá strana) a odebrat sledujícího; vrací nový vztah
  removeFriend: (token: string | null, userId: number) =>
    request<Person>(token, `friends/${userId}`, { method: 'DELETE' }),
  removeFollower: (token: string | null, userId: number) =>
    request<Person>(token, `friends/followers/${userId}`, { method: 'DELETE' }),
  followCounts: (token: string | null) => request<FollowCounts>(token, 'friends/counts'),
  // autor cesty, kterou přihlášený nesmí vidět
  tripOwner: (token: string | null, tripId: number) => request<Person>(token, `profiles/trips/${tripId}/owner`),
  search: (token: string | null, query: string) =>
    request<Person[]>(token, `profiles/search?q=${encodeURIComponent(query)}`),
  profile: (token: string | null, userId: number) => request<Profile>(token, `profiles/${userId}`),
  // blokování cestovatelů
  blocked: (token: string | null) => request<Person[]>(token, 'blocks'),
  block: (token: string | null, userId: number) => request<Person>(token, `blocks/${userId}`, { method: 'PUT' }),
  unblock: (token: string | null, userId: number) => request<Person>(token, `blocks/${userId}`, { method: 'DELETE' }),
  // cesta jiného cestovatele pro detail cesty jen pro čtení
  trip: (token: string | null, tripId: number) => request<TripView>(token, `profiles/trips/${tripId}`),
};
