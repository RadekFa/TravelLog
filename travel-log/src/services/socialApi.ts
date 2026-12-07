// Volání API sociálního modulu (sledování, přátelé = vzájemné sledování, profily, aktivita).
// Chyby vyhazuje se zprávou ze serveru, aby je stránka mohla zobrazit.
import { API_URL } from '../config/api';
import type { Trip } from '../context/TripContext';

// můj vztah k cestovateli: nesleduji, požádal(a) jsem o sledování, sleduji, přátelé (vzájemně), zablokovaný
export type Relation = 'NONE' | 'REQUESTED' | 'FOLLOWING' | 'FRIEND' | 'BLOCKED';
// jestli on sleduje mě (REQUESTED = žádá, můžu schválit)
export type FollowState = 'NONE' | 'REQUESTED' | 'APPROVED';
// veřejný účet, soukromý účet (vidí schválení sledující), jen já
export type ProfileVisibility = 'PUBLIC' | 'FOLLOWERS' | 'PRIVATE';
// komu se zobrazuje moje aktivita; všem jen s veřejným účtem
export type ActivityAudience = 'ONLY_ME' | 'FOLLOWERS' | 'EVERYONE';
// rozsah přehledu Aktivita: lidé, které sleduji, nebo i cestovatelé sdílející se všemi
export type FeedScope = 'FOLLOWING' | 'ALL';

// jiný cestovatel z pohledu přihlášeného uživatele (bez e-mailu)
export interface Person {
  id: number;
  username: string;
  fullName: string | null;
  avatarUrl: string | null;
  relation: Relation;
  followsMe: FollowState;
}

// čekající žádost o sledování
export interface FollowRequest {
  user: Person;
  createdAt: string;
}

// kdo žádá o sledování mě (ke schválení) a o čí sledování žádám já
export interface FollowRequests {
  incoming: FollowRequest[];
  outgoing: FollowRequest[];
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
  type: 'TRIP' | 'ACHIEVEMENT';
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
  // u sdíleného úspěchu popisek autora
  note?: string | null;
}

// cesta jiného cestovatele s autorem (detail cesty jen pro čtení)
export interface TripView {
  owner: Person;
  trip: Trip;
}

// moje aktivita: vlastní příspěvky, vyhodnocené publikum a počet přátel
export interface MyActivity {
  audience: ActivityAudience;
  followers: number;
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

// chyba odpovědi serveru i se stavovým kódem (403/404 = nepřístupné, ostatní = porucha)
export class ApiError extends Error {
  status: number;
  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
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
    throw new ApiError(message, response.status);
  }
  return response.status === 204 ? (undefined as T) : response.json();
};

export const socialApi = {
  friends: (token: string | null) => request<Person[]>(token, 'friends'),
  // po stránkách: before = datum posledního načteného příspěvku (bez něj první stránka)
  feed: (token: string | null, scope: FeedScope = 'FOLLOWING', before?: string) =>
    request<FeedItem[]>(token, `friends/feed?scope=${scope}${before ? `&before=${encodeURIComponent(before)}` : ''}`),
  // vlastní příspěvky a komu se zobrazují
  myActivity: (token: string | null, before?: string) =>
    request<MyActivity>(token, `friends/feed/mine${before ? `?before=${encodeURIComponent(before)}` : ''}`),
  // sledování: každá akce vrací nový vztah k cestovateli
  follow: (token: string | null, userId: number) => request<Person>(token, `follows/${userId}`, { method: 'POST' }),
  unfollow: (token: string | null, userId: number) => request<Person>(token, `follows/${userId}`, { method: 'DELETE' }),
  approve: (token: string | null, userId: number) => request<Person>(token, `follows/requests/${userId}/approve`, { method: 'POST' }),
  removeFollower: (token: string | null, userId: number) => request<Person>(token, `follows/followers/${userId}`, { method: 'DELETE' }),
  requests: (token: string | null) => request<FollowRequests>(token, 'follows/requests'),
  incomingCount: (token: string | null) => request<{ incoming: number }>(token, 'follows/requests/count'),
  followers: (token: string | null) => request<Person[]>(token, 'follows/followers'),
  following: (token: string | null) => request<Person[]>(token, 'follows/following'),
  followCounts: (token: string | null) => request<FollowCounts>(token, 'follows/counts'),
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
