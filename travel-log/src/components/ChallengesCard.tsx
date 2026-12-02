import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Camera, Check, Flag, Flame, Gamepad2, Heart, MessageCircle, NotebookPen, Plane, Sparkles, Target, Trophy, Wallet, type LucideIcon } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { playApi, type ChallengeItem, type ChallengeOverview } from "../services/playApi";
import { daysBetween, todayIso } from "../utils/tripStatus";
import "../styles/componentsStyles/ChallengesCard.scss";

// ikona a místo v aplikaci, kde se výzva plní
const CHALLENGE_UI: Record<string, { icon: LucideIcon; to: string }> = {
  write_entries: { icon: NotebookPen, to: '/profile' },
  play_quiz: { icon: Gamepad2, to: '/quiz' },
  perfect_quiz: { icon: Trophy, to: '/quiz' },
  add_photos: { icon: Camera, to: '/profile' },
  comment_friends: { icon: MessageCircle, to: '/friends' },
  like_trips: { icon: Heart, to: '/friends' },
  dream_big: { icon: Sparkles, to: '/countries' },
  track_expenses: { icon: Wallet, to: '/profile' },
  record_trip: { icon: Plane, to: '/map' },
  new_country: { icon: Flag, to: '/next' },
};

const ChallengeRow: React.FC<{ item: ChallengeItem; index: number }> = ({ item, index }) => {
  const { t } = useLanguage();
  const ui = CHALLENGE_UI[item.code] ?? { icon: Target, to: '/map' };
  const Icon = ui.icon;
  return (
    <li className={`challenge-row${item.completed ? ' completed' : ''}`} style={{ animationDelay: `${index * 0.06}s` }}>
      <Link to={ui.to}>
        <span className="challenge-icon">{item.completed ? <Check size={18} strokeWidth={3} /> : <Icon size={18} />}</span>
        <span className="challenge-text">
          <strong>{t(`challenges.${item.code}`, { target: item.target })}</strong>
          <span className="challenge-bar" role="progressbar" aria-valuemin={0} aria-valuemax={item.target} aria-valuenow={item.progress}
                aria-label={t(`challenges.${item.code}`, { target: item.target })}>
            <span style={{ width: `${(item.progress / item.target) * 100}%` }} />
          </span>
        </span>
        <span className="challenge-side">
          <small>{item.progress}/{item.target}</small>
          <span className="challenge-xp">{item.completed ? t('challenges.done') : `+${item.xp} XP`}</span>
        </span>
      </Link>
    </li>
  );
};

// výzvy týdne a měsíce na hlavní stránce; nově splněné výzvy oznámí
const ChallengesCard: React.FC = () => {
  const { token } = useAuth();
  const { t, plural } = useLanguage();
  const { showAlert } = useAlertToast();
  const { showAchievement } = useAchievementToast();
  const [overview, setOverview] = useState<ChallengeOverview | null>(null);

  useEffect(() => {
    let ignore = false;
    playApi.challenges(token)
      .then((data) => {
        if (ignore) return;
        setOverview(data);
        data.newlyCompleted.forEach((code) => showAlert(t('challenges.completed_toast', { name: t(`challenges.name_${code}`) }), 'success'));
        data.newlyUnlocked.forEach((a) => showAchievement({
          code: a.code, title: t(`achievements.${a.code}.title`), svgIcon: achievementIcons[a.code] ?? fallbackAchievementIcon,
        }));
      })
      .catch((err) => console.error('Challenges load failed:', err));
    return () => { ignore = true; };
  }, [token, t, showAlert, showAchievement]);

  if (!overview) return null;
  const today = todayIso();
  const weekDone = overview.weekly.filter((c) => c.completed).length;

  return (
    <section className="card challenges-card fade-in-up">
      <header className="challenges-header">
        <div>
          <h2><Target size={20} /> {t('challenges.title')}</h2>
          <p>{t('challenges.subtitle', { done: weekDone, total: overview.weekly.length })}</p>
        </div>
        {overview.streakWeeks > 0 && (
          <span className="challenges-streak"><Flame size={16} /> {plural('challenges.streak', overview.streakWeeks)}</span>
        )}
      </header>

      <div className="challenges-columns">
        <div>
          <h3>{t('challenges.week')} <span>{plural('challenges.days_left', daysBetween(today, overview.weekEnds) + 1)}</span></h3>
          <ul>{overview.weekly.map((item, i) => <ChallengeRow key={item.code} item={item} index={i} />)}</ul>
        </div>
        <div>
          <h3>{t('challenges.month')} <span>{plural('challenges.days_left', daysBetween(today, overview.monthEnds) + 1)}</span></h3>
          <ul>{overview.monthly.map((item, i) => <ChallengeRow key={item.code} item={item} index={i + 3} />)}</ul>
        </div>
      </div>
    </section>
  );
};

export default ChallengesCard;
