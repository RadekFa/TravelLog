import { useEffect, useMemo, useState } from "react";
import { Check, Lock, Share2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTrips } from "../context/TripContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { categoryOf, gamificationApi, rarityOf, type Achievement, type AchievementCategory } from "../services/gamificationApi";
import ShareAchievementDialog from "./ShareAchievementDialog";
import { ErrorState, LoadingState } from "./StateMessage";
import '../styles/componentsStyles/Achievements.scss';

type Filter = 'all' | 'unlocked' | 'locked';
const CATEGORIES: AchievementCategory[] = ['explorer', 'regions', 'journeys', 'diary', 'community'];
const COLLAPSED_COUNT = 8;

// řazení: získané od nejnovějšího, rozpracované podle pokroku
const byProgress = (a: Achievement, b: Achievement) => {
  if (a.unlocked !== b.unlocked) return a.unlocked ? -1 : 1;
  if (a.unlocked) return (b.earnedAt ?? '').localeCompare(a.earnedAt ?? '');
  return b.currentValue / b.requirementValue - a.currentValue / a.requirementValue;
};

const Achievements = () => {
  // null = načítá se; failed = načtení selhalo
  const [loaded, setAchievements] = useState<Achievement[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);
  const [filter, setFilter] = useState<Filter>('all');
  const [category, setCategory] = useState<AchievementCategory | 'all'>('all');
  const [isExpanded, setIsExpanded] = useState(false);
  // úspěch, který uživatel právě sdílí do Aktivity
  const [sharing, setSharing] = useState<Achievement | null>(null);
  const { token } = useAuth();
  const { trips } = useTrips();
  const { t, lang } = useLanguage();

  // úspěchy se po změně cest načtou znovu (mohly přibýt nebo ubýt)
  useEffect(() => {
    let ignore = false;
    gamificationApi.achievements(token)
      .then((data) => { if (!ignore) setAchievements(data); })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token, trips, attempt]);

  const achievements = useMemo(() => loaded ?? [], [loaded]);
  const unlockedCount = achievements.filter((a) => a.unlocked).length;
  const visible = useMemo(() => achievements
    .filter((a) => filter === 'all' || (filter === 'unlocked') === a.unlocked)
    .filter((a) => category === 'all' || categoryOf(a.type) === category)
    .sort(byProgress), [achievements, filter, category]);
  const shown = isExpanded ? visible : visible.slice(0, COLLAPSED_COUNT);

  const filters: { key: Filter; label: string }[] = [
    { key: 'all', label: t('achievements_ui.filter_all') },
    { key: 'unlocked', label: t('achievements_ui.filter_unlocked') },
    { key: 'locked', label: t('achievements_ui.filter_locked') },
  ];

  if (loaded === null) {
    return (
      <section className="achievements-section">
        <div className="section-title"><h2>{t('profile.achievements')}</h2></div>
        {failed
          ? <ErrorState onRetry={() => { setFailed(false); setAttempt((n) => n + 1); }} />
          : <LoadingState />}
      </section>
    );
  }

  return (
    <section className="achievements-section">
      <div className="section-title">
        <h2>{t('profile.achievements')}</h2>
        <span className="achievements-count">{unlockedCount} / {achievements.length}</span>
      </div>

      <div className="achievements-overall" role="progressbar" aria-valuemin={0} aria-valuemax={achievements.length} aria-valuenow={unlockedCount}
           aria-label={t('profile.achievements')}>
        <span style={{ width: `${achievements.length ? (unlockedCount / achievements.length) * 100 : 0}%` }} />
      </div>

      <div className="achievements-filters">
        <div className="segmented" role="tablist">
          {filters.map((f) => (
            <button key={f.key} type="button" role="tab" aria-selected={filter === f.key}
                    className={filter === f.key ? 'active' : ''} onClick={() => setFilter(f.key)}>{f.label}</button>
          ))}
        </div>
        <div className="achievement-categories">
          {(['all', ...CATEGORIES] as const).map((c) => (
            <button key={c} type="button" className={`chip${category === c ? ' chip-accent' : ''}`} onClick={() => setCategory(c)}>
              {t(`achievements_ui.category_${c}`)}
            </button>
          ))}
        </div>
      </div>

      <div className="achievements-grid">
        {shown.map((a) => {
          const progressPercent = Math.min((a.currentValue / a.requirementValue) * 100, 100);
          const rarity = rarityOf(a.holdersPercent);
          return (
            <article key={a.code} className={`achievement-card card ${a.unlocked ? "unlocked" : "locked"} rarity-${rarity}`}>
              {a.unlocked && (
                <button type="button" className={`achievement-share${a.sharedAt ? " shared" : ""}`} onClick={() => setSharing(a)}
                        aria-label={a.sharedAt ? t('achievements_ui.shared_edit', { name: t(`achievements.${a.code}.title`) })
                          : t('achievements_ui.share_aria', { name: t(`achievements.${a.code}.title`) })}
                        title={a.sharedAt ? t('achievements_ui.shared') : t('achievements_ui.share')}>
                  {a.sharedAt ? <Check size={14} strokeWidth={3} /> : <Share2 size={14} />}
                  <span>{a.sharedAt ? t('achievements_ui.shared') : t('achievements_ui.share')}</span>
                </button>
              )}
              <div className="achievement-medal">
                <div className="icon-container" dangerouslySetInnerHTML={{ __html: achievementIcons[a.code] ?? fallbackAchievementIcon }} />
                {!a.unlocked && <span className="medal-lock"><Lock size={12} strokeWidth={3} /></span>}
              </div>

              <div className="info">
                <h3>{t(`achievements.${a.code}.title`)}</h3>
                <p>{t(`achievements.${a.code}.description`)}</p>
              </div>

              {a.unlocked ? (
                <div className="achievement-meta">
                  <span className={`rarity-chip rarity-${rarity}`}>{t(`achievements_ui.rarity_${rarity}`)}</span>
                  <span>{a.earnedAt
                    ? new Date(a.earnedAt).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' })
                    : t('achievements_ui.unlocked')}</span>
                </div>
              ) : (
                <div className="progress-wrapper">
                  <div className="progress-bar"><div className="fill" style={{ width: `${progressPercent}%` }} /></div>
                  <span className="progress-num">{Math.min(a.currentValue, a.requirementValue)} / {a.requirementValue}</span>
                </div>
              )}
              <span className="holders">{t('achievements_ui.holders', { percent: a.holdersPercent.toLocaleString(lang) })}</span>
            </article>
          );
        })}
      </div>

      {sharing && (
        <ShareAchievementDialog
          achievement={sharing}
          onClose={() => setSharing(null)}
          onShare={async (note) => setAchievements(await gamificationApi.share(token, sharing.code, note))}
          onUnshare={async () => setAchievements(await gamificationApi.unshare(token, sharing.code))}
        />
      )}

      {visible.length > COLLAPSED_COUNT && (
        <div className="footer-action">
          <button className="btn btn-secondary" onClick={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? t('profile.show_less_achievements') : t('profile.view_all_achievements')}
          </button>
        </div>
      )}
    </section>
  );
};

export default Achievements;
