import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Heart, MessageCircle } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import type { FeedItem } from "../services/socialApi";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { coverPhoto } from "../utils/media";
import { API_URL } from "../config/api";
import { timeAgo } from "../utils/timeAgo";
import PersonAvatar from "./PersonAvatar";
import { PostHeader, PostMenu } from "./FeedPost";

const MAX_TILES = 3;

// úspěchy jednoho cestovatele získané po sobě jako jeden příspěvek
export const AchievementPost: React.FC<{ items: FeedItem[]; onBlocked?: (userId: number) => void }> = ({ items, onBlocked }) => {
  const { t, plural } = useLanguage();
  const first = items[0];
  // víc než tři úspěchy: dvě dlaždice a zbytek jako „+N“
  const shown = items.length > MAX_TILES ? items.slice(0, MAX_TILES - 1) : items;
  const hidden = items.slice(shown.length);
  return (
    <article className="trip-post card achievement-post">
      <PostHeader
        user={first.user}
        date={first.date}
        action={items.length === 1 ? t('social.post_achievement') : plural('social.post_achievements', items.length)}
        menu={<PostMenu user={first.user} onBlocked={onBlocked} />}
      />
      <ul className={`achievement-tiles count-${Math.min(items.length, MAX_TILES)}`}>
        {shown.map((item) => (
          <li key={item.achievementCode}>
            <span className="achievement-tile-icon"
                  dangerouslySetInnerHTML={{ __html: achievementIcons[item.achievementCode!] ?? fallbackAchievementIcon }} />
            <strong>{t(`achievements.${item.achievementCode}.title`)}</strong>
            {items.length === 1 && <span>{t(`achievements.${item.achievementCode}.description`)}</span>}
          </li>
        ))}
        {hidden.length > 0 && (
          <li className="achievement-more" title={hidden.map((item) => t(`achievements.${item.achievementCode}.title`)).join(", ")}>
            <strong>+{hidden.length}</strong>
            <span>{hidden.map((item) => t(`achievements.${item.achievementCode}.title`)).join(", ")}</span>
          </li>
        )}
      </ul>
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

const NEWS_VISIBLE = 3;

// lajky a komentáře ostatních u mých cest (mimo proud příspěvků)
export const FeedNews: React.FC<{ items: FeedItem[] }> = ({ items }) => {
  const { t, lang } = useLanguage();
  const [expanded, setExpanded] = useState(false);
  if (items.length === 0) return null;
  const shown = expanded ? items : items.slice(0, NEWS_VISIBLE);
  return (
    <section className="feed-news card">
      <h2><Heart size={16} aria-hidden /> {t('social.news_title')}</h2>
      <ul>
        {shown.map((item) => (
          <li key={`${item.type}-${item.tripId}-${item.user.id}-${item.date}`}>
            <Link to={`/users/${item.user.id}`} className="news-avatar">
              <PersonAvatar person={item.user} size={36} />
              <span className={`news-badge ${item.type.toLowerCase()}`}>
                {item.type === "LIKE" ? <Heart size={10} /> : <MessageCircle size={10} />}
              </span>
            </Link>
            <Link to={`/trips/${item.tripId}`} className="news-text">
              <strong>{item.user.username}</strong>{" "}
              {t(item.type === "LIKE" ? 'social.feed_like' : 'social.feed_comment', { country: t(`countries.${item.countryCode}`) })}
              {item.commentText && <span className="news-quote">„{item.commentText}“</span>}
              <time dateTime={item.date}>{timeAgo(item.date, lang)}</time>
            </Link>
            <img className="news-flag" src={countryFlag(item.countryCode!)} alt="" />
          </li>
        ))}
      </ul>
      {items.length > NEWS_VISIBLE && (
        <button type="button" className="post-link" onClick={() => setExpanded(!expanded)}>
          {expanded ? t('social.news_less') : t('social.news_more', { count: items.length - NEWS_VISIBLE })}
        </button>
      )}
    </section>
  );
};
