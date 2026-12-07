import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Crown, Trophy, Users } from 'lucide-react';
import PersonAvatar from './PersonAvatar';
import { EmptyState, ErrorState, LoadingState } from './StateMessage';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { gamificationApi, type LeaderboardEntry } from '../services/gamificationApi';
import '../styles/componentsStyles/Leaderboard.scss';

// žebříček přihlášeného uživatele a jeho přátel podle zkušenostních bodů
const Leaderboard: React.FC = () => {
  const { token } = useAuth();
  const { t, lang, plural } = useLanguage();
  const [entries, setEntries] = useState<LeaderboardEntry[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let ignore = false;
    gamificationApi.leaderboard(token)
      .then((data) => { if (!ignore) setEntries(data); })
      .catch((error) => {
        console.error('Leaderboard load failed:', error);
        if (!ignore) setFailed(true);
      });
    return () => { ignore = true; };
  }, [token]);

  if (failed) return <ErrorState text={t('social.load_failed')} />;
  if (!entries) return <LoadingState text={t('social.loading')} />;

  const podium = entries.slice(0, 3);
  // pořadí na stupních vítězů: 2. – 1. – 3.
  const podiumOrder = [podium[1], podium[0], podium[2]].filter(Boolean);
  const maxXp = Math.max(entries[0]?.xp ?? 1, 1);

  return (
    <div className="leaderboard">
      <p className="leaderboard-hint"><Trophy size={15} /> {t('gamification.leaderboard_hint')}</p>

      {entries.length > 1 && (
        <div className="podium">
          {podiumOrder.map((entry) => {
            const place = entries.indexOf(entry) + 1;
            return (
              <Link key={entry.person.id} to={entry.me ? '/profile' : `/users/${entry.person.id}`} className={`podium-place place-${place}`}>
                {place === 1 && <Crown size={22} className="podium-crown" />}
                <PersonAvatar person={entry.person} size={place === 1 ? 76 : 60} />
                <strong>{entry.me ? t('gamification.you') : entry.person.username}</strong>
                <span>{t('gamification.xp_total', { xp: entry.xp.toLocaleString(lang) })}</span>
                <div className="podium-step">{place}</div>
              </Link>
            );
          })}
        </div>
      )}

      <ol className="leaderboard-list card">
        {entries.map((entry, index) => (
          <li key={entry.person.id} className={entry.me ? 'me' : ''}>
            <Link to={entry.me ? '/profile' : `/users/${entry.person.id}`}>
              <span className="leaderboard-rank">{index + 1}</span>
              <PersonAvatar person={entry.person} size={42} />
              <span className="leaderboard-name">
                <strong>{entry.me ? `${entry.person.username} (${t('gamification.you')})` : entry.person.username}</strong>
                <span>{t('gamification.level', { level: entry.level })} · {t(`gamification.rank_${entry.rank}`)} · {plural('gamification.countries', entry.countries)}</span>
              </span>
              <span className="leaderboard-xp">
                <strong>{entry.xp.toLocaleString(lang)}</strong>
                <span className="leaderboard-bar"><span style={{ width: `${(entry.xp / maxXp) * 100}%` }} /></span>
              </span>
            </Link>
          </li>
        ))}
      </ol>

      {entries.length === 1 && <EmptyState compact icon={<Users size={22} />} text={t('gamification.leaderboard_empty')} />}
    </div>
  );
};

export default Leaderboard;
