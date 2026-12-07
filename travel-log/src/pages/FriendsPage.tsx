import React, { useCallback, useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Globe, Inbox, Newspaper, Search, SearchX, Send, UserRound, Users } from "lucide-react";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage";
import PageHeader from "../components/PageHeader";
import Leaderboard from "../components/Leaderboard";
import PersonAvatar from "../components/PersonAvatar";
import FeedPost from "../components/FeedPost";
import { AchievementPost, FeedStories } from "../components/FeedExtras";
import FriendActionButton from "../components/FriendActionButton";
import FeedLoadMore, { type FeedPaging } from "../components/FeedLoadMore";
import FeedAside from "../components/FeedAside";
import { useIsDesktop } from "../utils/useMediaQuery";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useFriends } from "../context/FriendsContext";
import { useSettings } from "../context/SettingsContext";
import { socialApi, type FeedItem, type FeedScope, type FollowCounts, type FollowRequests, type MyActivity, type Person } from "../services/socialApi";
import { AUDIENCE_ICONS } from "../data/audience";
import { effectiveAudience } from "../utils/activityAudience";
import { FEED_PAGE } from "../utils/feedPaging";
import "../styles/pagesStyles/FriendsPage.scss";

const TABS = ["activity", "mine", "leaderboard", "people"] as const;
type Tab = typeof TABS[number];
// seznamy v záložce Lidé
const PEOPLE_LISTS = ["friends", "followers", "following", "requests"] as const;
type PeopleList = typeof PEOPLE_LISTS[number];
// starší odkazy (oznámení, profil) vedou na samostatné záložky – převedou se na záložku Lidé
const LEGACY_TABS: Record<string, PeopleList | null> = { friends: "friends", follows: "followers", requests: "requests", find: null };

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
  if (state.status === "loading") return <LoadingState text={t('social.loading')} />;
  if (state.status === "error") return <ErrorState text={t('social.load_failed')} />;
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
type Post = { kind: "trip" | "achievement"; item: FeedItem };

const postKey = (item: FeedItem) => item.type === "TRIP" ? `trip-${item.tripId}` : `ach-${item.user.id}-${item.achievementCode}`;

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
      <ActivityFeed key={scope} scope={scope} onShowAll={() => changeScope("ALL")} />
    </div>
  );
};

const ActivityFeed: React.FC<{ scope: FeedScope; onShowAll: () => void }> = ({ scope, onShowAll }) => {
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
        <div className="card empty-state feed-empty">
          <span className="empty-icon"><Users size={28} /></span>
          <h3>{t('social.no_activity_title')}</h3>
          <p>{t(scope === "ALL" ? 'social.no_activity_all' : 'social.no_activity')}</p>
          <div className="feed-empty-actions">
            <Link to="/friends?tab=find" className="btn btn-primary btn-sm"><Search size={16} /> {t('social.tab_find')}</Link>
            {scope !== "ALL" && <button type="button" className="btn btn-secondary btn-sm" onClick={onShowAll}><Globe size={16} /> {t('social.show_everyone')}</button>}
          </div>
        </div>
      )}
      <div className="feed-posts">
        {posts.map((post) => post.kind === "trip"
          ? <FeedPost key={`trip-${post.item.tripId}`} item={post.item} highlighted={highlighted === post.item.tripId} onBlocked={removeAuthor} />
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
        <EmptyState compact icon={<Newspaper size={22} />} text={t('my_activity.empty')} />
      ) : (
        <div className="feed-posts">
          {posts.map((post) => post.kind === "trip"
            ? <FeedPost key={`trip-${post.item.tripId}`} item={post.item} audience={audience} />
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
  if (friends.data.length === 0) return <EmptyState compact icon={<Users size={22} />} text={t('social.no_friends')} />;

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
      <h2 className="friends-section-title first">{t('social.incoming_title')}</h2>
      {requests.data.incoming.length === 0
        ? <EmptyState compact icon={<Inbox size={22} />} text={t('social.no_incoming')} />
        : <ul className="person-list">{requests.data.incoming.map((r) => <PersonRow key={r.user.id} person={r.user} onChange={update} />)}</ul>}

      <h2 className="friends-section-title">{t('social.outgoing_title')}</h2>
      {requests.data.outgoing.length === 0
        ? <EmptyState compact icon={<Send size={22} />} text={t('social.no_outgoing')} />
        : <ul className="person-list">{requests.data.outgoing.map((r) => <PersonRow key={r.user.id} person={r.user} onChange={update} />)}</ul>}
    </>
  );
};

// sledující nebo sledovaní s tlačítky sledování
const FollowList: React.FC<{ kind: "followers" | "following" }> = ({ kind }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [people, setPeople] = useLoad<Person[]>(() => socialApi[kind](token), [token, kind]);

  if (people.status !== "ready") return <StatusMessage state={people} />;
  if (people.data.length === 0) return <EmptyState compact icon={<UserRound size={22} />} text={t(kind === "followers" ? 'social.no_followers' : 'social.no_following')} />;

  const update = (changed: Person) =>
    setPeople({ status: "ready", data: people.data.map((p) => (p.id === changed.id ? changed : p)) });

  return <ul className="person-list">{people.data.map((p) => <PersonRow key={p.id} person={p} onChange={update} />)}</ul>;
};

// lidé: hledání cestovatelů a pod ním přátelé, sledující, sledovaní a žádosti
const PeopleTab: React.FC<{ list: PeopleList; onList: (list: PeopleList) => void; focusSearch: boolean }> = ({ list, onList, focusSearch }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const { incomingRequests } = useFriends();
  const [query, setQuery] = useState("");
  const [debounced, setDebounced] = useState("");
  const [counts, setCounts] = useState<FollowCounts | null>(null);

  // hledá se až chvíli po dopsání, ne při každém stisku klávesy
  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let ignore = false;
    socialApi.followCounts(token).then((data) => { if (!ignore) setCounts(data); }).catch(() => { /* počty jsou doplněk */ });
    return () => { ignore = true; };
  }, [token, list]);

  const [results, setResults] = useLoad<Person[]>(
    () => (debounced.length < 2 ? Promise.resolve([]) : socialApi.search(token, debounced)),
    [token, debounced]
  );

  const update = (changed: Person) =>
    results.status === "ready" && setResults({ status: "ready", data: results.data.map((p) => (p.id === changed.id ? changed : p)) });

  const count = (name: PeopleList) => (name === "requests" ? incomingRequests : counts?.[name] ?? null);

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
          autoFocus={focusSearch}
        />
      </label>
      {debounced.length >= 2 ? (
        results.status !== "ready" ? <StatusMessage state={results} />
          : results.data.length === 0 ? <EmptyState compact icon={<SearchX size={22} />} text={t('social.no_results')} />
          : <ul className="person-list">{results.data.map((p) => <PersonRow key={p.id} person={p} onChange={update} />)}</ul>
      ) : (
        <>
          <nav className="people-lists" aria-label={t('social.tab_people')}>
            {PEOPLE_LISTS.map((name) => {
              const value = count(name);
              return (
                <button key={name} type="button" aria-pressed={list === name} className={list === name ? "active" : ""} onClick={() => onList(name)}>
                  {t(`social.list_${name}`)}
                  {value !== null && value > 0 && <span className={name === "requests" ? "tab-badge" : "people-count"}>{value}</span>}
                </button>
              );
            })}
          </nav>
          {list === "friends" && <FriendsTab />}
          {list === "followers" && <FollowList kind="followers" />}
          {list === "following" && <FollowList kind="following" />}
          {list === "requests" && <RequestsTab />}
        </>
      )}
    </>
  );
};

const FriendsPage: React.FC = () => {
  const { t } = useLanguage();
  const { incomingRequests } = useFriends();
  const [searchParams, setSearchParams] = useSearchParams();
  const requested = searchParams.get("tab") ?? "";
  const legacy = requested in LEGACY_TABS;
  const tab: Tab = legacy ? "people" : TABS.includes(requested as Tab) ? (requested as Tab) : "activity";
  const requestedList = legacy ? LEGACY_TABS[requested] : searchParams.get("list");
  const list: PeopleList = PEOPLE_LISTS.includes(requestedList as PeopleList) ? (requestedList as PeopleList) : "friends";
  // na počítači je vedle proudu příspěvků místo na přehled (sledující, žádosti, žebříček)
  const isDesktop = useIsDesktop();
  const withAside = isDesktop && (tab === "activity" || tab === "mine");

  return (
    <div className="friends-page">
      <div className={`page friends-layout${withAside ? " with-aside" : ""}`}>
        <PageHeader title={t('bottom_menu.community')} subtitle={t('social.subtitle')} />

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
              {name === "people" && incomingRequests > 0 && <span className="tab-badge">{incomingRequests}</span>}
            </button>
          ))}
        </nav>

        <div className={withAside ? "friends-split" : undefined}>
          <section className="friends-panel fade-in-up" role="tabpanel" key={tab}>
            {tab === "activity" && <ActivityTab />}
            {tab === "mine" && <MyActivityTab />}
            {tab === "leaderboard" && <Leaderboard />}
            {tab === "people" && (
              <PeopleTab list={list} focusSearch={requested === "find"}
                         onList={(next) => setSearchParams({ tab: "people", list: next }, { replace: true })} />
            )}
          </section>
          {withAside && <FeedAside />}
        </div>
      </div>

    </div>
  );
};

export default FriendsPage;
