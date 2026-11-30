import React, { useRef, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ChevronLeft, ChevronRight, Globe, Heart, MessageCircle, NotebookPen, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { API_URL } from "../config/api";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { transportIcons } from "../data/transport";
import { COMMENT_MAX_LENGTH, reactionsApi, type TripComment, type TripReactions } from "../services/reactionsApi";
import type { CommentPreview, FeedItem, Person } from "../services/socialApi";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { daysBetween } from "../utils/tripStatus";
import { dateRange, timeAgo } from "../utils/timeAgo";
import PersonAvatar from "./PersonAvatar";
import "../styles/componentsStyles/FeedPost.scss";

const toPreview = (comment: TripComment): CommentPreview => ({
  authorId: comment.author.id, username: comment.author.username, text: comment.text, createdAt: comment.createdAt,
});

// hlavička příspěvku: kdo, kde a kdy
export const PostHeader: React.FC<{ user: Person; subtitle: React.ReactNode; date: string }> = ({ user, subtitle, date }) => {
  const { t, lang } = useLanguage();
  return (
    <header className="post-header">
      <Link to={`/users/${user.id}`} className="post-avatar"><PersonAvatar person={user} size={38} /></Link>
      <div className="post-who">
        <Link to={`/users/${user.id}`} className="post-username">{user.username}</Link>
        <span className="post-subtitle">{subtitle}</span>
      </div>
      <div className="post-when">
        {user.relation !== "FRIEND" && <span className="post-public"><Globe size={11} aria-hidden /> {t('social.feed_public')}</span>}
        <time dateTime={date}>{timeAgo(date, lang)}</time>
      </div>
    </header>
  );
};

// fotky cesty jako posuvná galerie; bez fotek „pohlednice“ s obrázkem země
const PostMedia: React.FC<{ item: FeedItem; onDoubleLike: () => void; burst: number }> = ({ item, onDoubleLike, burst }) => {
  const { t, lang } = useLanguage();
  const trip = item.trip!;
  const iso = trip.country.isoCode;
  const slidesRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const photos = trip.photos;

  const go = (next: number) => {
    const slides = slidesRef.current;
    if (slides) slides.scrollTo({ left: next * slides.clientWidth, behavior: "smooth" });
  };

  return (
    <div className={`post-media${photos.length ? " has-photos" : " postcard"}`} onDoubleClick={onDoubleLike}>
      {photos.length > 0 ? (
        <>
          <div className="post-slides" ref={slidesRef}
               onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
            {photos.map((photo, i) => (
              <img key={photo.id} src={`${API_URL}${photo.url}`} alt={photo.caption ?? t('social.post_photo_of', { index: i + 1, total: photos.length })}
                   loading="lazy" draggable={false} />
            ))}
          </div>
          {photos.length > 1 && (
            <>
              <span className="post-counter">{index + 1}/{photos.length}</span>
              {index > 0 && (
                <button type="button" className="post-nav prev" onClick={() => go(index - 1)} aria-label={t('social.post_prev_photo')}>
                  <ChevronLeft size={18} />
                </button>
              )}
              {index < photos.length - 1 && (
                <button type="button" className="post-nav next" onClick={() => go(index + 1)} aria-label={t('social.post_next_photo')}>
                  <ChevronRight size={18} />
                </button>
              )}
              <span className="post-dots" aria-hidden>
                {photos.map((photo, i) => <span key={photo.id} className={i === index ? "active" : undefined} />)}
              </span>
            </>
          )}
        </>
      ) : (
        <>
          <picture>
            <source srcSet={countryImage(iso, "avif")} type="image/avif" />
            <source srcSet={countryImage(iso, "webp")} type="image/webp" />
            <img src={countryImage(iso, "jpg")} alt="" loading="lazy" draggable={false} />
          </picture>
          <div className="postcard-caption">
            <img src={countryFlag(iso)} alt="" />
            <div>
              <strong>{t(`countries.${iso}`)}</strong>
              <span>{dateRange(trip.arrivalDate, trip.departureDate, lang)}</span>
            </div>
          </div>
        </>
      )}
      {burst > 0 && <span key={burst} className="post-burst" aria-hidden><Heart size={92} /></span>}
    </div>
  );
};

// příspěvek s cestou přítele: fotky, lajky dvojklikem, popisek a komentáře
const FeedPost: React.FC<{ item: FeedItem; highlighted?: boolean }> = ({ item, highlighted }) => {
  const { token } = useAuth();
  const { t, plural, lang } = useLanguage();
  const { showAchievement } = useAchievementToast();
  const trip = item.trip!;
  const iso = trip.country.isoCode;

  const [likes, setLikes] = useState(item.likes ?? 0);
  const [liked, setLiked] = useState(item.likedByMe ?? false);
  const [likers, setLikers] = useState<Person[]>(item.likers ?? []);
  const [commentCount, setCommentCount] = useState(item.comments ?? 0);
  const [preview, setPreview] = useState<CommentPreview[]>(item.latestComments ?? []);
  const [thread, setThread] = useState<TripComment[] | null>(null);
  const [threadOpen, setThreadOpen] = useState(false);
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [burst, setBurst] = useState(0);
  const [captionOpen, setCaptionOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  // stav ze serveru po každé akci (počty, lajkující, vlákno) a oznámení nově získaných úspěchů
  const apply = (result: TripReactions) => {
    setLikes(result.likes);
    setLiked(result.likedByMe);
    setLikers(result.likers.slice(0, 3));
    setCommentCount(result.comments.length);
    setPreview(result.comments.slice(-2).map(toPreview));
    setThread(result.comments);
    result.newlyUnlocked.forEach((achievement) => showAchievement({
      code: achievement.code,
      title: t(`achievements.${achievement.code}.title`),
      svgIcon: achievementIcons[achievement.code] ?? fallbackAchievementIcon,
    }));
  };

  const run = async (action: () => Promise<TripReactions>, rollback?: () => void) => {
    setBusy(true);
    setError(false);
    try {
      apply(await action());
      return true;
    } catch {
      rollback?.();
      setError(true);
      return false;
    } finally {
      setBusy(false);
    }
  };

  // lajk se ukáže hned, při chybě se vrátí zpět
  const toggleLike = () => {
    const was = liked;
    setLiked(!was);
    setLikes((n) => n + (was ? -1 : 1));
    run(() => was ? reactionsApi.unlike(token, trip.id) : reactionsApi.like(token, trip.id), () => {
      setLiked(was);
      setLikes((n) => n + (was ? 1 : -1));
    });
  };

  // dvojklik na fotku lajk jen přidá (jako na Instagramu), srdce se ukáže vždy
  const doubleLike = () => {
    setBurst(Date.now());
    if (!liked && !busy) toggleLike();
  };

  const openThread = async () => {
    setThreadOpen(true);
    if (!thread) await run(() => reactionsApi.get(token, trip.id));
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (await run(() => reactionsApi.comment(token, trip.id, text.trim()))) setText("");
  };

  const days = daysBetween(trip.arrivalDate, trip.departureDate) + 1;
  const TransportIcon = trip.transportMode ? transportIcons[trip.transportMode] : null;
  const note = trip.note?.trim() ?? "";
  const longNote = note.length > 140;
  const shownComments: CommentPreview[] = threadOpen && thread ? thread.map(toPreview) : preview;

  return (
    <article id={`post-${trip.id}`} className={`feed-post card${highlighted ? " highlighted" : ""}`}>
      <PostHeader
        user={item.user}
        date={item.date}
        subtitle={<><img src={countryFlag(iso)} alt="" /> {t(`countries.${iso}`)}</>}
      />

      <PostMedia item={item} onDoubleLike={doubleLike} burst={burst} />

      <div className="post-actions">
        <button type="button" className={`post-action like${liked ? " active" : ""}`} onClick={toggleLike} disabled={busy}
                aria-pressed={liked} aria-label={liked ? t('reactions.unlike') : t('reactions.like')}>
          <Heart size={24} />
        </button>
        <button type="button" className="post-action" aria-label={t('reactions.comments_toggle')}
                onClick={() => { openThread(); inputRef.current?.focus(); }}>
          <MessageCircle size={24} />
        </button>
        <Link to={`/trips/${trip.id}`} className="post-action open" aria-label={t('social.post_open_trip')}>
          <ArrowUpRight size={24} />
        </Link>
        <span className="post-meta">
          <span>{plural('social.post_days', days)}</span>
          {TransportIcon && <span><TransportIcon size={14} aria-hidden /> {t(`transport.${trip.transportMode}`)}</span>}
          {trip.entries.length > 0 && (
            <Link to={`/trips/${trip.id}`}><NotebookPen size={14} aria-hidden /> {plural('social.post_entries', trip.entries.length)}</Link>
          )}
        </span>
      </div>

      <div className="post-body">
        <p className="post-likes">
          {likes > 0 && likers.length > 0 && (
            <span className="post-likers" aria-hidden>
              {likers.slice(0, 3).map((person) => <PersonAvatar key={person.id} person={person} size={20} />)}
            </span>
          )}
          {likes === 0 ? <span className="muted">{t('social.post_first_like')}</span>
            : likers.length === 0 ? plural('social.post_likes', likes)
            : likes === 1 ? t('reactions.liked_by_one', { name: likers[0].username })
            : plural('reactions.liked_by_many', likes - 1, { name: likers[0].username })}
        </p>

        {note && (
          <p className={`post-caption${longNote && !captionOpen ? " clamped" : ""}`}>
            <Link to={`/users/${item.user.id}`} className="post-username">{item.user.username}</Link> {note}
          </p>
        )}
        {longNote && !captionOpen && (
          <button type="button" className="post-link" onClick={() => setCaptionOpen(true)}>{t('social.post_more')}</button>
        )}

        {commentCount > shownComments.length && !threadOpen && (
          <button type="button" className="post-link" onClick={openThread}>
            {t('social.post_view_comments', { count: commentCount })}
          </button>
        )}
        {threadOpen && thread === null && !error && <p className="post-muted">{t('reactions.loading')}</p>}
        {shownComments.length > 0 && (
          <ul className="post-comments">
            {shownComments.map((comment, i) => {
              const full = threadOpen ? thread?.[i] : undefined;
              return (
                <li key={full?.id ?? `${comment.authorId}-${comment.createdAt}`}>
                  <p>
                    <Link to={`/users/${comment.authorId}`} className="post-username">{comment.username}</Link> {comment.text}
                  </p>
                  {full?.canDelete && (
                    <button type="button" className="post-comment-delete" disabled={busy}
                            onClick={() => run(() => reactionsApi.deleteComment(token, trip.id, full.id))}
                            aria-label={t('reactions.delete_comment')}>
                      <X size={13} />
                    </button>
                  )}
                </li>
              );
            })}
          </ul>
        )}
        {threadOpen && thread !== null && commentCount > 2 && (
          <button type="button" className="post-link" onClick={() => setThreadOpen(false)}>{t('social.post_hide_comments')}</button>
        )}

        {/* u pohlednice jsou data přímo na obrázku */}
        {trip.photos.length > 0 && (
          <time className="post-date" dateTime={trip.arrivalDate}>{dateRange(trip.arrivalDate, trip.departureDate, lang)}</time>
        )}
      </div>

      <form className="post-comment-form" onSubmit={send}>
        <input ref={inputRef} value={text} onChange={(e) => setText(e.target.value)} maxLength={COMMENT_MAX_LENGTH}
               placeholder={t('social.post_add_comment')} aria-label={t('social.post_add_comment')} />
        <button type="submit" disabled={busy || !text.trim()}>{t('social.post_publish')}</button>
      </form>
      {error && <p className="post-error" role="alert">{t('reactions.failed')}</p>}
    </article>
  );
};

export default FeedPost;
