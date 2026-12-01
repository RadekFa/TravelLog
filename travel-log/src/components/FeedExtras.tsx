import React from "react";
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
