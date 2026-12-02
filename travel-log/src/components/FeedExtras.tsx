import React from "react";
import { Link } from "react-router-dom";
import { ChevronRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import type { ActivityAudience, FeedItem } from "../services/socialApi";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { coverPhoto } from "../utils/media";
import { API_URL } from "../config/api";
import PersonAvatar from "./PersonAvatar";
import { PostHeader, PostMenu } from "./FeedPost";

// sdílený úspěch jako příspěvek: velká dlaždice s ikonou a popisek, který k němu autor napsal
export const AchievementPost: React.FC<{ item: FeedItem; onBlocked?: (userId: number) => void; audience?: ActivityAudience }> = ({ item, onBlocked, audience }) => {
  const { t } = useLanguage();
  return (
    <article className="trip-post card achievement-post">
      <PostHeader
        user={item.user}
        date={item.date}
        action={t('social.post_achievement')}
        audience={audience}
        menu={<PostMenu user={item.user} onBlocked={onBlocked} />}
      />
      <div className="achievement-tiles count-1">
        <div className="achievement-tile">
          <span className="achievement-tile-icon"
                dangerouslySetInnerHTML={{ __html: achievementIcons[item.achievementCode!] ?? fallbackAchievementIcon }} />
          <strong>{t(`achievements.${item.achievementCode}.title`)}</strong>
          <span>{t(`achievements.${item.achievementCode}.description`)}</span>
        </div>
      </div>
      {item.note && <p className="achievement-note">{item.note}</p>}
    </article>
  );
};

// sdílený Rok v cestování: čísla roku a vlajky, klepnutím se otevře celý příběh
const RECAP_FLAGS = 10;
export const RecapPost: React.FC<{ item: FeedItem; onBlocked?: (userId: number) => void; audience?: ActivityAudience }> = ({ item, onBlocked, audience }) => {
  const { t, plural } = useLanguage();
  const recap = item.recap!;
  const extra = recap.countryCodes.length - RECAP_FLAGS;
  return (
    <article className="trip-post card recap-post">
      <PostHeader
        user={item.user}
        date={item.date}
        action={t('social.post_recap', { year: recap.year })}
        audience={audience}
        menu={<PostMenu user={item.user} onBlocked={onBlocked} />}
      />
      <Link to={`/users/${item.user.id}/recap/${recap.year}`} className="recap-post-card">
        <span className="recap-post-kicker">{t('recap.title')}</span>
        <strong className="recap-post-year">{recap.year}</strong>
        <ul className="recap-post-stats">
          <li><strong>{recap.countries}</strong> {plural('recap.countries', recap.countries)}</li>
          <li><strong>{recap.daysAbroad}</strong> {plural('recap.days', recap.daysAbroad)}</li>
          <li><strong>{recap.continents}</strong> {plural('recap.continents_short', recap.continents)}</li>
        </ul>
        <ul className="recap-post-flags">
          {recap.countryCodes.slice(0, RECAP_FLAGS).map((iso) => <li key={iso}><img src={countryFlag(iso)} alt={t(`countries.${iso}`)} /></li>)}
          {extra > 0 && <li className="more">+{extra}</li>}
        </ul>
        <span className="recap-post-cta">{t('recap.watch')} <ChevronRight size={16} aria-hidden /></span>
      </Link>
      {item.note && <p className="achievement-note">{item.note}</p>}
    </article>
  );
};

// pás mini pohlednic s posledními cestami cestovatelů; klepnutí posune na jejich příspěvek
export const FeedStories: React.FC<{ trips: FeedItem[]; onOpen: (tripId: number) => void }> = ({ trips, onOpen }) => {
  const { t } = useLanguage();
  const seen = new Set<number>();
  const latest = trips.filter((item) => !seen.has(item.user.id) && seen.add(item.user.id));
  if (latest.length === 0) return null;
  return (
    <nav className="feed-strip" aria-label={t('social.stories_label')}>
      <ul>
        {latest.map((item, i) => {
          const iso = item.countryCode!;
          const cover = item.trip ? coverPhoto(item.trip.photos) : null;
          return (
            <li key={item.user.id} style={{ animationDelay: `${i * 0.05}s` }}>
              <button type="button" onClick={() => onOpen(item.tripId!)}>
                <img className="strip-cover" src={cover ? `${API_URL}${cover.url}` : countryImage(iso, "jpg")} alt="" loading="lazy" />
                <span className="strip-avatar"><PersonAvatar person={item.user} size={30} /></span>
                <span className="strip-text">
                  <strong>{item.user.username}</strong>
                  <span><img src={countryFlag(iso)} alt="" /> {t(`countries.${iso}`)}</span>
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </nav>
  );
};
