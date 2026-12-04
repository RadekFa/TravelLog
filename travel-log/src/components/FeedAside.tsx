import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Search, Trophy, UserPlus } from 'lucide-react';
import PersonAvatar from './PersonAvatar';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useSettings } from '../context/SettingsContext';
import { useFriends } from '../context/FriendsContext';
import { socialApi, type FollowCounts } from '../services/socialApi';
import { gamificationApi, type LeaderboardEntry } from '../services/gamificationApi';
import { API_URL } from '../config/api';
import { initialsAvatar } from '../utils/avatar';
import '../styles/componentsStyles/FeedAside.scss';

const TOP = 5;

// pravý sloupec vedle Aktivity na počítači: vlastní účet, žádosti o sledování, výřez žebříčku a hledání lidí
const FeedAside: React.FC = () => {
  const { token, user } = useAuth();
  const { settings } = useSettings();
  const { t, lang, plural } = useLanguage();
  const { incomingRequests } = useFriends();
  const [counts, setCounts] = useState<FollowCounts | null>(null);
  const [board, setBoard] = useState<LeaderboardEntry[] | null>(null);

  useEffect(() => {
    let ignore = false;
    // obojí je doplněk vedle Aktivity – při chybě se karta jen nezobrazí
    socialApi.followCounts(token).then((data) => { if (!ignore) setCounts(data); }).catch(() => {});
    gamificationApi.leaderboard(token).then((data) => { if (!ignore) setBoard(data); }).catch(() => {});
    return () => { ignore = true; };
  }, [token]);

  const name = user?.fullName || user?.username || t('profile.user_fallback');
  const avatar = settings.profilePictureUrl ? `${API_URL}${settings.profilePictureUrl}` : initialsAvatar(name);

  // první místa žebříčku; když v nich nejsem, přidá se na konec i můj řádek
  const myIndex = board ? board.findIndex((entry) => entry.me) : -1;
  const shown = board ? board.slice(0, TOP).map((entry, index) => ({ entry, place: index + 1 })) : [];
  if (board && myIndex >= TOP) shown.push({ entry: board[myIndex], place: myIndex + 1 });

  return (
    <aside className="feed-aside" aria-label={t('feed_aside.label')}>
      <section className="feed-aside-card feed-aside-me">
        <Link to="/profile" className="feed-aside-me-head">
          <img src={avatar} alt="" />
          <span>
            <strong>{name}</strong>
            {user?.username && <small>@{user.username}</small>}
          </span>
        </Link>
        {counts && (
          <div className="feed-aside-counts">
            <Link to="/friends?tab=people&list=followers"><strong>{counts.followers}</strong>{plural('follows.followers', counts.followers)}</Link>
            <Link to="/friends?tab=people&list=following"><strong>{counts.following}</strong>{plural('follows.following', counts.following)}</Link>
            <Link to="/friends?tab=people&list=friends"><strong>{counts.friends}</strong>{t('social.list_friends')}</Link>
          </div>
        )}
      </section>

      {incomingRequests > 0 && (
        <Link to="/friends?tab=people&list=requests" className="feed-aside-card feed-aside-requests">
          <span className="feed-aside-icon"><UserPlus size={18} /></span>
          <span>
            <strong>{t('feed_aside.requests_title')}</strong>
            <small>{plural('feed_aside.requests_waiting', incomingRequests)}</small>
          </span>
          <ChevronRight size={18} />
        </Link>
      )}

      {board && board.length > 1 && (
        <section className="feed-aside-card">
          <div className="feed-aside-title">
            <h2><Trophy size={16} /> {t('gamification.leaderboard_title')}</h2>
            <Link to="/friends?tab=leaderboard">{t('feed_aside.leaderboard_all')}</Link>
          </div>
          <ol className="feed-aside-board">
            {shown.map(({ entry, place }) => (
              <li key={entry.person.id} className={entry.me ? 'me' : undefined}>
                <Link to={entry.me ? '/profile' : `/users/${entry.person.id}`}>
                  <span className="feed-aside-place">{place}</span>
                  <PersonAvatar person={entry.person} size={32} />
                  <span className="feed-aside-name">{entry.me ? t('gamification.you') : entry.person.username}</span>
                  <span className="feed-aside-xp">{t('gamification.xp_total', { xp: entry.xp.toLocaleString(lang) })}</span>
                </Link>
              </li>
            ))}
          </ol>
        </section>
      )}

      <section className="feed-aside-card feed-aside-find">
        <h2>{t('feed_aside.find_title')}</h2>
        <p>{t('feed_aside.find_text')}</p>
        <Link to="/friends?tab=find" className="btn btn-secondary btn-sm"><Search size={16} /> {t('social.tab_find')}</Link>
      </section>
    </aside>
  );
};

export default FeedAside;
