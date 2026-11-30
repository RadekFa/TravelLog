import React, { useEffect, useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { Globe, Heart, MessageCircle, Search, Users } from "lucide-react";
import PageHeader from "../components/PageHeader";
import Leaderboard from "../components/Leaderboard";
import BottomMenu from "../components/BottomMenu";
import PersonAvatar from "../components/PersonAvatar";
import TripReactions from "../components/TripReactions";
import FriendActionButton from "../components/FriendActionButton";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useFriends } from "../context/FriendsContext";
import { useSettings } from "../context/SettingsContext";
import { socialApi, type FeedItem, type FeedScope, type FriendRequests, type Person } from "../services/socialApi";
import { countryFlag } from "../utils/countryAssets";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import "../styles/pagesStyles/FriendsPage.scss";

const TABS = ["activity", "leaderboard", "friends", "requests", "find"] as const;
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
    return localStorage.getItem(SCOPE_KEY) === "ALL" ? "ALL" : "FRIENDS";
  } catch {
    return "FRIENDS";
  }
};

// přepínač Přátelé / Vše a odkaz na nastavení, komu se zobrazuje moje aktivita
const FeedToolbar: React.FC<{ scope: FeedScope; onChange: (scope: FeedScope) => void }> = ({ scope, onChange }) => {
  const { t } = useLanguage();
  const { settings } = useSettings();
  const sharesWithEveryone = settings.profileVisibility === "PUBLIC" && settings.activityAudience === "EVERYONE";
  return (
    <div className="feed-toolbar">
      <div className="segmented feed-scope" role="group" aria-label={t('social.feed_scope')}>
        {(["FRIENDS", "ALL"] as const).map((value) => (
          <button key={value} type="button" className={scope === value ? "active" : ""} aria-pressed={scope === value}
                  onClick={() => onChange(value)}>
            {value === "FRIENDS" ? <Users size={15} aria-hidden /> : <Globe size={15} aria-hidden />}
            {t(`social.scope_${value}`)}
          </button>
        ))}
      </div>
      <Link to="/settings" className="feed-sharing">
        {t(sharesWithEveryone ? 'social.my_activity_EVERYONE' : 'social.my_activity_FRIENDS')}
        <span>{t('social.change')}</span>
      </Link>
    </div>
  );
};

const ActivityTab: React.FC = () => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [scope, setScope] = useState<FeedScope>(readScope);
  const [feed] = useLoad<FeedItem[]>(() => socialApi.feed(token, scope), [token, scope]);

  const changeScope = (next: FeedScope) => {
    setScope(next);
    try {
      localStorage.setItem(SCOPE_KEY, next);
    } catch {
      // úložiště prohlížeče není dostupné; volba platí jen do obnovení stránky
    }
  };

  return (
    <>
      <FeedToolbar scope={scope} onChange={changeScope} />
      {feed.status !== "ready" ? <StatusMessage state={feed} />
        : feed.data.length === 0 ? <p className="friends-empty">{t(scope === "ALL" ? 'social.no_activity_all' : 'social.no_activity')}</p>
        : <FeedList items={feed.data} />}
    </>
  );
};

const FeedList: React.FC<{ items: FeedItem[] }> = ({ items }) => {
  const { t, lang } = useLanguage();
  return (
    <ul className="feed-list">
      {items.map((item) => (
        <li key={`${item.type}-${item.tripId ?? item.achievementCode}-${item.user.id}-${item.date}`} className="feed-item">
          <Link to={`/users/${item.user.id}`}><PersonAvatar person={item.user} size={44} /></Link>
          <div className="feed-text">
            <p>
              <Link to={`/users/${item.user.id}`} className="feed-user">{item.user.username}</Link>{" "}
              {item.type === "TRIP" && t('social.feed_trip', { country: t(`countries.${item.countryCode}`) })}
              {item.type === "ACHIEVEMENT" && t('social.feed_achievement', { achievement: t(`achievements.${item.achievementCode}.title`) })}
              {item.type === "LIKE" && (
                <Link to={`/trips/${item.tripId}`} className="feed-trip-link">{t('social.feed_like', { country: t(`countries.${item.countryCode}`) })}</Link>
              )}
              {item.type === "COMMENT" && (
                <Link to={`/trips/${item.tripId}`} className="feed-trip-link">{t('social.feed_comment', { country: t(`countries.${item.countryCode}`) })}</Link>
              )}
            </p>
            {item.type === "COMMENT" && item.commentText && <p className="feed-quote">„{item.commentText}“</p>}
            <span className="feed-date">
              {new Date(item.date).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" })}
              {/* aktivita cestovatele, který není přítel (sdílí ji se všemi) */}
              {(item.type === "TRIP" || item.type === "ACHIEVEMENT") && item.user.relation !== "FRIEND" && (
                <span className="feed-public"><Globe size={12} aria-hidden /> {t('social.feed_public')}</span>
              )}
            </span>
            {item.type === "TRIP" && item.tripId && (
              <TripReactions tripId={item.tripId} initialLikes={item.likes} initialComments={item.comments} initialLiked={item.likedByMe} />
            )}
          </div>
          {item.type === "LIKE" || item.type === "COMMENT" ? (
            <span className={`feed-reaction-icon ${item.type.toLowerCase()}`}>
              {item.type === "LIKE" ? <Heart size={18} /> : <MessageCircle size={18} />}
            </span>
          ) : item.type === "TRIP" ? (
            <img className="feed-flag" src={countryFlag(item.countryCode!)} alt="" />
          ) : (
            <span
              className="feed-achievement-icon"
              dangerouslySetInnerHTML={{ __html: achievementIcons[item.achievementCode!] ?? fallbackAchievementIcon }}
            />
          )}
        </li>
      ))}
    </ul>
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
  const [requests, setRequests] = useLoad<FriendRequests>(() => socialApi.requests(token), [token]);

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
        : <ul className="person-list">{requests.data.incoming.map((r) => <PersonRow key={r.id} person={r.user} onChange={update} />)}</ul>}

      <h2 className="friends-section-title">{t('social.outgoing_title')}</h2>
      {requests.data.outgoing.length === 0
        ? <p className="friends-empty">{t('social.no_outgoing')}</p>
        : <ul className="person-list">{requests.data.outgoing.map((r) => <PersonRow key={r.id} person={r.user} onChange={update} />)}</ul>}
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
          {tab === "leaderboard" && <Leaderboard />}
          {tab === "friends" && <FriendsTab />}
          {tab === "requests" && <RequestsTab />}
          {tab === "find" && <FindTab />}
        </section>
      </div>

      <BottomMenu />
    </div>
  );
};

export default FriendsPage;
