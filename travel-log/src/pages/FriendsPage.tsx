import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Globe, Search, Users } from "lucide-react";
import PageHeader from "../components/PageHeader";
import Leaderboard from "../components/Leaderboard";
import BottomMenu from "../components/BottomMenu";
import PersonAvatar from "../components/PersonAvatar";
import FeedPost from "../components/FeedPost";
import { AchievementPost, FeedStories, RecapPost } from "../components/FeedExtras";
import FriendActionButton from "../components/FriendActionButton";
import FeedLoadMore, { type FeedPaging } from "../components/FeedLoadMore";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useFriends } from "../context/FriendsContext";
import { useSettings } from "../context/SettingsContext";
import { socialApi, type FeedItem, type FeedScope, type FollowRequests, type MyActivity, type Person } from "../services/socialApi";
import { AUDIENCE_ICONS } from "../data/audience";
import { effectiveAudience } from "../utils/activityAudience";
import { FEED_PAGE } from "../utils/feedPaging";
import "../styles/pagesStyles/FriendsPage.scss";

const TABS = ["activity", "mine", "leaderboard", "friends", "follows", "requests", "find"] as const;
type Tab = typeof TABS[number];

// stav načítání dat jedné záložky
type Load<T> = { status: "loading" } | { status: "error" } | { status: "ready"; data: T };

// načte data záložky a zahodí odpověď, pokud se mezitím změnila závislost (např. hledaný text)
const useLoad = <T,>(loader: () => Promise<T>, deps: unknown[]): [Load<T>, React.Dispatch<React.SetStateAction<Load<T>>>] => {
  const [state, setState] = useState<Load<T>>({ status: "loading" });
  useEffect(() => {
    let ignore = false;
    loader()
      .then((data) => { if (!ignore) setState({ status: "ready", data }); })
      .catch(() => { if (!ignore) setState({ status: "error" }); });
    return () => { ignore = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, deps);
  return [state, setState];
};

// řádek s cestovatelem: avatar, jméno a akce podle vztahu
const PersonRow: React.FC<{ person: Person; onChange: (p: Person) => void; allowRemove?: boolean }> = ({ person, onChange, allowRemove }) => (
  <li className="person-row">
    <Link to={`/users/${person.id}`} className="person-link">
      <PersonAvatar person={person} size={48} />
      <span className="person-names">
        <strong>{person.username}</strong>
        {person.fullName && <span>{person.fullName}</span>}
      </span>
    </Link>
    <FriendActionButton person={person} onChange={onChange} allowRemove={allowRemove} />
  </li>
);

const StatusMessage: React.FC<{ state: Load<unknown> }> = ({ state }) => {
  const { t } = useLanguage();
  if (state.status === "loading") return <p className="friends-empty">{t('social.loading')}</p>;
  if (state.status === "error") return <p className="friends-empty error">{t('social.load_failed')}</p>;
  return null;
};

// zvolený rozsah aktivity si prohlížeč pamatuje (jen pohodlí, bez něj platí „Přátelé“)
const SCOPE_KEY = "travellog.feedScope";
const readScope = (): FeedScope => {
  try {
    return localStorage.getItem(SCOPE_KEY) === "ALL" ? "ALL" : "FOLLOWING";
  } catch {
    return "FOLLOWING";
  }
};

// přepínač Přátelé / Vše a odkaz na nastavení, komu se zobrazuje moje aktivita
const FeedToolbar: React.FC<{ scope: FeedScope; onChange: (scope: FeedScope) => void }> = ({ scope, onChange }) => {
  const { t } = useLanguage();
  const { settings } = useSettings();
  const audience = effectiveAudience(settings.profileVisibility, settings.activityAudience);
  return (
    <div className="feed-toolbar">
      <div className="segmented feed-scope" role="group" aria-label={t('social.feed_scope')}>
        {(["FOLLOWING", "ALL"] as const).map((value) => (
          <button key={value} type="button" className={scope === value ? "active" : ""} aria-pressed={scope === value}
                  onClick={() => onChange(value)}>
            {value === "FOLLOWING" ? <Users size={15} aria-hidden /> : <Globe size={15} aria-hidden />}
            {t(`social.scope_${value}`)}
          </button>
        ))}
      </div>
      <Link to="/settings" className="feed-sharing">
        {t(`social.my_activity_${audience}`)}
        <span>{t('social.change')}</span>
      </Link>
    </div>
  );
};

// proud příspěvků: cesty a sdílené úspěchy, každý jako samostatný příspěvek
type Post = { kind: "trip" | "achievement" | "recap"; item: FeedItem };

const postKey = (item: FeedItem) => item.type === "TRIP" ? `trip-${item.tripId}`
  : item.type === "RECAP" ? `recap-${item.user.id}-${item.recap?.year}` : `ach-${item.user.id}-${item.achievementCode}`;

// dočítání starších příspěvků: kurzor je datum posledního načteného, duplicity se zahodí
const useFeedPaging = (items: FeedItem[] | null, fetchPage: (before: string) => Promise<FeedItem[]>,
                       append: (more: FeedItem[]) => void) => {
  const [paging, setPaging] = useState<FeedPaging>("idle");
  const loadMore = useCallback(async () => {
    if (!items || items.length === 0 || paging === "loading" || paging === "done") return;
    setPaging("loading");
    try {
      const more = await fetchPage(items[items.length - 1].date);
      const known = new Set(items.map(postKey));
      append(more.filter((item) => !known.has(postKey(item))));
      setPaging(more.length < FEED_PAGE ? "done" : "idle");
    } catch {
      setPaging("error");
    }
  }, [items, paging, fetchPage, append]);
  // první stránka kratší než celá stránka znamená, že starší příspěvky nejsou
  const effective: FeedPaging = items && items.length < FEED_PAGE && paging === "idle" ? "done" : paging;
  return { paging: effective, loadMore };
};

const toPosts = (items: FeedItem[]): Post[] => items.flatMap((item): Post[] =>
  item.type === "TRIP" && item.trip ? [{ kind: "trip", item }]
    : item.type === "ACHIEVEMENT" ? [{ kind: "achievement", item }]
    : item.type === "RECAP" && item.recap ? [{ kind: "recap", item }]
    : []);

const ActivityTab: React.FC = () => {
  const [scope, setScope] = useState<FeedScope>(readScope);

  const changeScope = (next: FeedScope) => {
    setScope(next);
    try {
      localStorage.setItem(SCOPE_KEY, next);
    } catch {
      // úložiště prohlížeče není dostupné; volba platí jen do obnovení stránky
    }
  };

  return (
    <div className="feed-column">
      <FeedToolbar scope={scope} onChange={changeScope} />
      {/* změna rozsahu načte proud znovu od začátku (včetně stránkování) */}
      <ActivityFeed key={scope} scope={scope} />
    </div>
  );
};

const ActivityFeed: React.FC<{ scope: FeedScope }> = ({ scope }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [feed, setFeed] = useLoad<FeedItem[]>(() => socialApi.feed(token, scope), [token, scope]);
  const [highlighted, setHighlighted] = useState<number | null>(null);
  const fetchPage = useCallback((before: string) => socialApi.feed(token, scope, before), [token, scope]);
  const append = useCallback((more: FeedItem[]) => setFeed((current) =>
    current.status === "ready" ? { status: "ready", data: [...current.data, ...more] } : current), [setFeed]);
  const { paging, loadMore } = useFeedPaging(feed.status === "ready" ? feed.data : null, fetchPage, append);

  // klepnutí na kroužek posune na příspěvek a krátce ho zvýrazní
  const openPost = (tripId: number) => {
    document.getElementById(`post-${tripId}`)?.scrollIntoView({ behavior: "smooth", block: "start" });
    setHighlighted(tripId);
    window.setTimeout(() => setHighlighted((current) => (current === tripId ? null : current)), 1600);
  };

  // po zablokování z nabídky příspěvku zmizí z Aktivity všechno od zablokovaného
  const removeAuthor = (userId: number) => {
    if (feed.status === "ready") setFeed({ status: "ready", data: feed.data.filter((item) => item.user.id !== userId) });
  };

  const items = feed.status === "ready" ? feed.data : [];
  const posts = toPosts(items);
  // kroužky nahoře ukazují jen čerstvé cesty z první stránky, ne cesty dočtené při posouvání
  const tripItems = items.slice(0, FEED_PAGE).filter((item) => item.type === "TRIP" && item.trip);

  if (feed.status !== "ready") return <StatusMessage state={feed} />;
  return (
    <>
      <FeedStories trips={tripItems} onOpen={openPost} />
      {posts.length === 0 && (
        <p className="friends-empty">{t(scope === "ALL" ? 'social.no_activity_all' : 'social.no_activity')}</p>
      )}
      <div className="feed-posts">
        {posts.map((post) => post.kind === "trip"
          ? <FeedPost key={`trip-${post.item.tripId}`} item={post.item} highlighted={highlighted === post.item.tripId} onBlocked={removeAuthor} />
          : post.kind === "recap" ? <RecapPost key={postKey(post.item)} item={post.item} onBlocked={removeAuthor} />
          : <AchievementPost key={postKey(post.item)} item={post.item} onBlocked={removeAuthor} />)}
      </div>
      {posts.length > 0 && <FeedLoadMore paging={paging} onLoad={loadMore} />}
    </>
  );
};

// moje aktivita: komu se zobrazuje a vlastní příspěvky tak, jak je vidí ostatní
const MyActivityTab: React.FC = () => {
  const { token } = useAuth();
  const { t, plural } = useLanguage();
  const [mine, setMine] = useLoad<MyActivity>(() => socialApi.myActivity(token), [token]);
  const fetchPage = useCallback(async (before: string) => (await socialApi.myActivity(token, before)).items, [token]);
  const append = useCallback((more: FeedItem[]) => setMine((current) =>
    current.status === "ready" ? { status: "ready", data: { ...current.data, items: [...current.data.items, ...more] } } : current), [setMine]);
  const { paging, loadMore } = useFeedPaging(mine.status === "ready" ? mine.data.items : null, fetchPage, append);

  if (mine.status !== "ready") return <StatusMessage state={mine} />;
  const { audience, followers, items } = mine.data;
  const Icon = AUDIENCE_ICONS[audience];
  const posts = toPosts(items);

  return (
    <div className="feed-column">
      <section className={`card my-audience audience-${audience.toLowerCase()}`}>
        <span className="my-audience-icon"><Icon size={22} aria-hidden /></span>
        <div>
          <h2>{audience === "FOLLOWERS" ? plural('my_activity.title_FOLLOWERS', followers) : t(`my_activity.title_${audience}`)}</h2>
          <p>{t(`my_activity.text_${audience}`)}</p>
        </div>
        <Link to="/settings" className="btn btn-sm btn-ghost">{t('my_activity.change')}</Link>
      </section>
      {posts.length === 0 ? (
        <p className="friends-empty">{t('my_activity.empty')}</p>
      ) : (
        <div className="feed-posts">
          {posts.map((post) => post.kind === "trip"
            ? <FeedPost key={`trip-${post.item.tripId}`} item={post.item} audience={audience} />
            : post.kind === "recap" ? <RecapPost key={postKey(post.item)} item={post.item} audience={audience} />
            : <AchievementPost key={postKey(post.item)} item={post.item} audience={audience} />)}
        </div>
      )}
      {posts.length > 0 && <FeedLoadMore paging={paging} onLoad={loadMore} />}
    </div>
  );
};

const FriendsTab: React.FC = () => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [friends, setFriends] = useLoad<Person[]>(() => socialApi.friends(token), [token]);

  if (friends.status !== "ready") return <StatusMessage state={friends} />;
  if (friends.data.length === 0) return <p className="friends-empty">{t('social.no_friends')}</p>;

  // odebraný přítel ze seznamu zmizí
  const update = (changed: Person) =>
    setFriends({ status: "ready", data: friends.data.filter((p) => p.id !== changed.id || changed.relation === "FRIEND") });

  return (
    <ul className="person-list">
      {friends.data.map((person) => <PersonRow key={person.id} person={person} onChange={update} allowRemove />)}
    </ul>
  );
};

const RequestsTab: React.FC = () => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [requests, setRequests] = useLoad<FollowRequests>(() => socialApi.requests(token), [token]);

  if (requests.status !== "ready") return <StatusMessage state={requests} />;

  // vyřízená žádost ze seznamu zmizí
  const update = (changed: Person) => setRequests({
    status: "ready",
    data: {
      incoming: requests.data.incoming.filter((r) => r.user.id !== changed.id),
      outgoing: requests.data.outgoing.filter((r) => r.user.id !== changed.id),
    },
  });

  return (
    <>
      <h2 className="friends-section-title">{t('social.incoming_title')}</h2>
      {requests.data.incoming.length === 0
        ? <p className="friends-empty">{t('social.no_incoming')}</p>
        : <ul className="person-list">{requests.data.incoming.map((r) => <PersonRow key={r.user.id} person={r.user} onChange={update} />)}</ul>}

      <h2 className="friends-section-title">{t('social.outgoing_title')}</h2>
      {requests.data.outgoing.length === 0
        ? <p className="friends-empty">{t('social.no_outgoing')}</p>
        : <ul className="person-list">{requests.data.outgoing.map((r) => <PersonRow key={r.user.id} person={r.user} onChange={update} />)}</ul>}
    </>
  );
};

// sledující a sledovaní: dva seznamy s tlačítky sledování
const FollowsTab: React.FC = () => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [followers, setFollowers] = useLoad<Person[]>(() => socialApi.followers(token), [token]);
  const [following, setFollowing] = useLoad<Person[]>(() => socialApi.following(token), [token]);

  const replace = (list: Load<Person[]>, changed: Person): Load<Person[]> =>
    list.status === "ready" ? { status: "ready", data: list.data.map((p) => (p.id === changed.id ? changed : p)) } : list;
  const update = (changed: Person) => {
    setFollowers(replace(followers, changed));
    setFollowing(replace(following, changed));
  };

  return (
    <>
      <h2 className="friends-section-title">{t('social.followers_title')}</h2>
      {followers.status !== "ready" ? <StatusMessage state={followers} />
        : followers.data.length === 0 ? <p className="friends-empty">{t('social.no_followers')}</p>
        : <ul className="person-list">{followers.data.map((p) => <PersonRow key={p.id} person={p} onChange={update} />)}</ul>}

      <h2 className="friends-section-title">{t('social.following_title')}</h2>
      {following.status !== "ready" ? <StatusMessage state={following} />
        : following.data.length === 0 ? <p className="friends-empty">{t('social.no_following')}</p>
        : <ul className="person-list">{following.data.map((p) => <PersonRow key={p.id} person={p} onChange={update} />)}</ul>}
    </>
  );
};

const FindTab: React.FC = () => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");

  // hledá se až chvíli po dopsání, ne při každém stisku klávesy
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  const [results, setResults] = useLoad<Person[]>(
    () => (debounced.length < 2 ? Promise.resolve([]) : socialApi.search(token, debounced)),
    [token, debounced]
  );

  const update = (changed: Person) =>
    results.status === "ready" && setResults({ status: "ready", data: results.data.map((p) => (p.id === changed.id ? changed : p)) });

  return (
    <>
      <label className="search-field friends-search">
        <Search size={18} />
        <input
          className="input"
          type="search"
          value={query}
          onChange={(e) => setQuery(e.target.value)}
          placeholder={t('social.search_placeholder')}
          aria-label={t('social.search_label')}
          autoFocus
        />
      </label>
      {debounced.length < 2 ? (
        <p className="friends-empty">{t('social.search_hint')}</p>
      ) : results.status !== "ready" ? (
        <StatusMessage state={results} />
      ) : results.data.length === 0 ? (
        <p className="friends-empty">{t('social.no_results')}</p>
      ) : (
        <ul className="person-list">{results.data.map((p) => <PersonRow key={p.id} person={p} onChange={update} />)}</ul>
      )}
    </>
  );
};

const FriendsPage: React.FC = () => {
  const { t } = useLanguage();
  const { incomingRequests } = useFriends();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab");
  const tab: Tab = TABS.includes(requested as Tab) ? (requested as Tab) : "activity";

  return (
    <div className="friends-page">
      <div className="page friends-layout">
        <PageHeader title={t('social.title')} subtitle={t('social.subtitle')} />

        <nav className="segmented friends-tabs" role="tablist">
          {TABS.map((name) => (
            <button
              key={name}
              role="tab"
              aria-selected={tab === name}
              className={tab === name ? "active" : ""}
              onClick={() => setSearchParams({ tab: name })}
            >
              {t(`social.tab_${name}`)}
              {name === "requests" && incomingRequests > 0 && <span className="tab-badge">{incomingRequests}</span>}
            </button>
          ))}
        </nav>

        <section className="friends-panel fade-in-up" role="tabpanel" key={tab}>
          {tab === "activity" && <ActivityTab />}
          {tab === "mine" && <MyActivityTab />}
          {tab === "leaderboard" && <Leaderboard />}
          {tab === "friends" && <FriendsTab />}
          {tab === "follows" && <FollowsTab />}
          {tab === "requests" && <RequestsTab />}
          {tab === "find" && <FindTab />}
        </section>
      </div>

      <BottomMenu />
    </div>
  );
};

export default FriendsPage;
