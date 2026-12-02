import React, { useEffect, useRef, useState } from "react";
import { Link } from "react-router-dom";
import {
  ArrowUpRight, Ban, CalendarDays, Flag, ChevronLeft, ChevronRight, Globe, Heart, MessageCircle, NotebookPen, Send, UserRound, Users, Volume2, VolumeX, X,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { API_URL } from "../config/api";
import type { TripPhoto } from "../context/TripContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { transportIcons } from "../data/transport";
import { COMMENT_MAX_LENGTH, reactionsApi, type TripComment, type TripReactions } from "../services/reactionsApi";
import type { ActivityAudience, CommentPreview, FeedItem, Person } from "../services/socialApi";
import AudienceBadge from "./AudienceBadge";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { daysBetween } from "../utils/tripStatus";
import { dateRange, timeAgo } from "../utils/timeAgo";
import PersonAvatar from "./PersonAvatar";
import CommentThread, { type ThreadComment } from "./CommentThread";
import ActionMenu from "./ActionMenu";
import { useAlertToast } from "../context/AlertToastContext";
import { socialApi } from "../services/socialApi";
import ReportDialog from "./ReportDialog";
import MentionInput from "./MentionInput";
import "../styles/componentsStyles/FeedPost.scss";
import "../styles/componentsStyles/TripCompanions.scss";

// náhled: poslední dva komentáře nejvyšší úrovně s počtem odpovědí (odpovědi se ukážou ve vlákně)
const toPreviews = (comments: TripComment[]): CommentPreview[] => comments
  .filter((c) => !c.parentId)
  .slice(-2)
  .map((c) => ({
    id: c.id, author: c.author, text: c.text, createdAt: c.createdAt, edited: c.edited, canEdit: c.canEdit,
    canDelete: c.canDelete, likes: c.likes, likedByMe: c.likedByMe, replies: comments.filter((r) => r.parentId === c.id).length,
    mentions: c.mentions,
  }));

// nabídka „⋯“ u příspěvku: profil autora a jeho zablokování (příspěvky autora pak z Aktivity zmizí)
export const PostMenu: React.FC<{ user: Person; onBlocked?: (userId: number) => void; reportTripId?: number }> = ({ user, onBlocked, reportTripId }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const { showAlert } = useAlertToast();
  const [reporting, setReporting] = useState(false);
  const block = async () => {
    try {
      await socialApi.block(token, user.id);
      showAlert(t('blocking.blocked_toast', { name: user.username }), 'success');
      onBlocked?.(user.id);
    } catch {
      showAlert(t('social.action_failed'), 'error');
    }
  };
  return (
    <>
      <ActionMenu label={t('social.post_menu')} className="tp-menu" items={[
        { key: "profile", label: t('social.view_profile'), icon: UserRound, to: `/users/${user.id}` },
        ...(reportTripId ? [{ key: "report", label: t('report.menu_TRIP'), icon: Flag, onSelect: () => setReporting(true) }] : []),
        { key: "block", label: t('blocking.block_user', { name: user.username }), icon: Ban, danger: true, onSelect: block,
          confirm: { message: t('blocking.confirm', { name: user.username }), confirmLabel: t('blocking.block') } },
      ]} />
      {reporting && reportTripId && <ReportDialog targetType="TRIP" targetId={reportTripId} onClose={() => setReporting(false)} />}
    </>
  );
};

// hlavička příspěvku: kdo, co udělal a kdy; vpravo nabídka „⋯“
// u vlastního příspěvku (audience) místo „veřejné“ a nabídky štítek, kdo příspěvek vidí
export const PostHeader: React.FC<{ user: Person; action: React.ReactNode; date: string; menu?: React.ReactNode; audience?: ActivityAudience }> = ({ user, action, date, menu, audience }) => {
  const { t, lang } = useLanguage();
  return (
    <header className="tp-head">
      <Link to={`/users/${user.id}`} className="tp-avatar" aria-label={`@${user.username}`}><PersonAvatar person={user} size={42} /></Link>
      <p className="tp-who">
        <Link to={`/users/${user.id}`} className="tp-name">{user.username}</Link>
        <span>{action} · <time dateTime={date}>{timeAgo(date, lang)}</time></span>
      </p>
      {audience ? <AudienceBadge audience={audience} /> : (
        <>
          {user.relation !== "FRIEND" && <span className="tp-public"><Globe size={12} aria-hidden /> {t('social.feed_public')}</span>}
          {menu}
        </>
      )}
    </header>
  );
};

// video ve feedu: ztlumeně se přehraje, když je na obrazovce, klepnutím se zastaví nebo pustí
const FeedVideo: React.FC<{ photo: TripPhoto; label: string }> = ({ photo, label }) => {
  const { t } = useLanguage();
  const ref = useRef<HTMLVideoElement>(null);
  const [playing, setPlaying] = useState(false);
  const [muted, setMuted] = useState(true);

  useEffect(() => {
    const video = ref.current;
    const calm = typeof window.matchMedia === "function" && window.matchMedia("(prefers-reduced-motion: reduce)").matches;
    if (!video || calm || typeof IntersectionObserver === "undefined") return;
    const observer = new IntersectionObserver(([entry]) => {
      if (entry.intersectionRatio >= 0.6) video.play().catch(() => { /* prohlížeč automatické přehrání odmítl */ });
      else video.pause();
    }, { threshold: [0, 0.6] });
    observer.observe(video);
    return () => observer.disconnect();
  }, []);

  const toggle = () => {
    const video = ref.current;
    if (!video) return;
    if (video.paused) video.play().catch(() => {});
    else video.pause();
  };

  return (
    <div className="tp-video">
      <video ref={ref} src={`${API_URL}${photo.url}`} muted={muted} loop playsInline preload="metadata" aria-label={label}
             onClick={toggle} onPlay={() => setPlaying(true)} onPause={() => setPlaying(false)} />
      {!playing && <span className="media-play tp-play" aria-hidden />}
      <button type="button" className="tp-sound" onClick={() => setMuted((m) => !m)}
              aria-label={t(muted ? 'social.post_sound_on' : 'social.post_sound_off')} aria-pressed={!muted}>
        {muted ? <VolumeX size={16} /> : <Volume2 size={16} />}
      </button>
    </div>
  );
};

// fotky a videa cesty jako posuvná galerie; bez nich pohlednice s obrázkem země
const PostMedia: React.FC<{ item: FeedItem; onDoubleLike: () => void; burst: number }> = ({ item, onDoubleLike, burst }) => {
  const { t, plural, lang } = useLanguage();
  const trip = item.trip!;
  const iso = trip.country.isoCode;
  const slidesRef = useRef<HTMLDivElement>(null);
  const [index, setIndex] = useState(0);
  const media = trip.photos;
  const days = daysBetween(trip.arrivalDate, trip.departureDate) + 1;
  const TransportIcon = trip.transportMode ? transportIcons[trip.transportMode] : null;

  const go = (next: number) => {
    const slides = slidesRef.current;
    if (slides) slides.scrollTo({ left: next * slides.clientWidth, behavior: "smooth" });
  };

  return (
    <div className={`tp-media${media.length ? "" : " postcard"}`} onDoubleClick={onDoubleLike}>
      {media.length > 0 ? (
        <div className="tp-slides" ref={slidesRef} tabIndex={0} role="region" aria-label={t('social.post_gallery')}
             onScroll={(e) => setIndex(Math.round(e.currentTarget.scrollLeft / Math.max(1, e.currentTarget.clientWidth)))}>
          {media.map((photo, i) => {
            const label = photo.caption ?? t('social.post_photo_of', { index: i + 1, total: media.length });
            return photo.video
              ? <FeedVideo key={photo.id} photo={photo} label={label} />
              : <img key={photo.id} src={`${API_URL}${photo.url}`} alt={label} loading="lazy" draggable={false} />;
          })}
        </div>
      ) : (
        <picture>
          <source srcSet={countryImage(iso, "avif")} type="image/avif" />
          <source srcSet={countryImage(iso, "webp")} type="image/webp" />
          <img src={countryImage(iso, "jpg")} alt="" loading="lazy" draggable={false} />
        </picture>
      )}

      <span className="tp-chip tp-place"><img src={countryFlag(iso)} alt="" /> {t(`countries.${iso}`)}</span>
      {media.length > 1 && <span className="tp-chip tp-counter">{index + 1}/{media.length}</span>}
      <span className="tp-chip tp-when">
        <CalendarDays size={13} aria-hidden /> {dateRange(trip.arrivalDate, trip.departureDate, lang)}
        <span className="tp-sep" aria-hidden>·</span> {plural('social.post_days', days)}
        {TransportIcon && <TransportIcon size={13} aria-label={t(`transport.${trip.transportMode}`)} />}
      </span>

      {media.length > 1 && (
        <>
          {index > 0 && (
            <button type="button" className="tp-nav prev" onClick={() => go(index - 1)} aria-label={t('social.post_prev_photo')}>
              <ChevronLeft size={18} />
            </button>
          )}
          {index < media.length - 1 && (
            <button type="button" className="tp-nav next" onClick={() => go(index + 1)} aria-label={t('social.post_next_photo')}>
              <ChevronRight size={18} />
            </button>
          )}
          <span className="tp-dots" aria-hidden>
            {media.map((photo, i) => <span key={photo.id} className={i === index ? "active" : undefined} />)}
          </span>
        </>
      )}
      {burst > 0 && <span key={burst} className="tp-burst" aria-hidden><Heart size={84} /></span>}
    </div>
  );
};

// příspěvek s cestou: média, popisek, odkaz na deník, „perforace“ a reakce
// audience je vyplněné u vlastního příspěvku (Moje aktivita): bez lajku vlastní cesty a bez nabídky
const FeedPost: React.FC<{ item: FeedItem; highlighted?: boolean; onBlocked?: (userId: number) => void; audience?: ActivityAudience }> = ({ item, highlighted, onBlocked, audience }) => {
  const mine = audience !== undefined;
  const { token } = useAuth();
  const { t, plural } = useLanguage();
  const { showAchievement } = useAchievementToast();
  const trip = item.trip!;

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
  // komentář, na který uživatel právě odpovídá
  const [replyTo, setReplyTo] = useState<ThreadComment | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  // stav ze serveru po každé akci (počty, lajkující, vlákno) a oznámení nově získaných úspěchů
  const apply = (result: TripReactions) => {
    setLikes(result.likes);
    setLiked(result.likedByMe);
    setLikers(result.likers.slice(0, 3));
    setCommentCount(result.comments.length);
    setPreview(toPreviews(result.comments));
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

  // dvojklik na média lajk jen přidá, srdce se ukáže vždy
  const doubleLike = () => {
    if (mine) return;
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
    if (await run(() => reactionsApi.comment(token, trip.id, text.trim(), replyTo?.id))) {
      setText("");
      // odpověď se ukáže ve vlákně pod komentářem
      if (replyTo) setThreadOpen(true);
      setReplyTo(null);
    }
  };

  const reply = (comment: ThreadComment) => {
    setReplyTo(comment);
    inputRef.current?.focus();
  };

  const likeComment = (comment: ThreadComment) =>
    run(() => comment.likedByMe
      ? reactionsApi.unlikeComment(token, trip.id, comment.id)
      : reactionsApi.likeComment(token, trip.id, comment.id));

  const note = trip.note?.trim() ?? "";
  const longNote = note.length > 160;
  // ve vlákně všechny komentáře i s odpověďmi, jinak náhled
  const inThread = threadOpen && thread !== null;
  const shownComments: ThreadComment[] = inThread ? thread : preview.filter((c) => c.id !== undefined) as ThreadComment[];
  const hiddenReplies = inThread ? undefined : Object.fromEntries(preview.map((c) => [c.id, c.replies ?? 0]));
  const entryTitles = trip.entries.map((entry) => entry.title).filter(Boolean).slice(0, 2).join(" · ");

  return (
    <article id={`post-${trip.id}`} className={`trip-post card${highlighted ? " highlighted" : ""}`}>
      <PostHeader user={item.user} date={item.date} action={t('social.post_added')} audience={audience}
                  menu={<PostMenu user={item.user} onBlocked={onBlocked} reportTripId={item.tripId ?? undefined} />} />

      <PostMedia item={item} onDoubleLike={doubleLike} burst={burst} />

      {(trip.companions?.length ?? 0) > 0 && (
        <p className="tp-companions">
          <Users size={15} aria-hidden /> {t('companions.with')}{" "}
          {trip.companions!.map((c, i) => (
            <React.Fragment key={c.id}>
              {i > 0 && (i === trip.companions!.length - 1 ? ` ${t('companions.and')} ` : ", ")}
              <Link to={`/users/${c.id}`}>@{c.username}</Link>
            </React.Fragment>
          ))}
        </p>
      )}

      {(note || trip.entries.length > 0) && (
        <div className="tp-story">
          {note && (
            <p className={`tp-caption${longNote && !captionOpen ? " clamped" : ""}`}>{note}</p>
          )}
          {longNote && !captionOpen && (
            <button type="button" className="tp-link" onClick={() => setCaptionOpen(true)}>{t('social.post_more')}</button>
          )}
          {trip.entries.length > 0 && (
            <Link to={`/trips/${trip.id}`} className="tp-diary">
              <NotebookPen size={15} aria-hidden />
              <strong>{plural('social.post_entries', trip.entries.length)}</strong>
              {entryTitles && <span>{entryTitles}</span>}
            </Link>
          )}
        </div>
      )}

      <div className="tp-perforation" aria-hidden />

      <div className="tp-reactions">
        <button type="button" className={`tp-react like${liked ? " active" : ""}`} onClick={toggleLike} disabled={busy || mine}
                aria-pressed={liked} aria-label={liked ? t('reactions.unlike') : t('reactions.like')}
                title={mine ? t('my_activity.own_like') : undefined}>
          <Heart size={17} /> <span>{likes}</span>
        </button>
        <button type="button" className={`tp-react${threadOpen ? " open" : ""}`} aria-label={t('reactions.comments_toggle')}
                onClick={() => { openThread(); inputRef.current?.focus(); }}>
          <MessageCircle size={17} /> <span>{commentCount}</span>
        </button>
        <span className="tp-likers">
          {likes > 0 && likers.length > 0 && (
            <span className="tp-likers-avatars" aria-hidden>
              {likers.slice(0, 3).map((person) => <PersonAvatar key={person.id} person={person} size={22} />)}
            </span>
          )}
          <span className="tp-likers-text">
            {likes === 0 ? t('social.post_first_like')
              : likers.length === 0 ? plural('social.post_likes', likes)
              : likes === 1 ? t('reactions.liked_by_one', { name: likers[0].username })
              : plural('reactions.liked_by_many', likes - 1, { name: likers[0].username })}
          </span>
        </span>
        <Link to={`/trips/${trip.id}`} className="tp-open" aria-label={t('social.post_open_trip')}>
          <ArrowUpRight size={18} />
        </Link>
      </div>

      <div className="tp-thread">
        {commentCount > shownComments.length && !inThread && (
          <button type="button" className="tp-link" onClick={openThread}>
            {t('social.post_view_comments', { count: commentCount })}
          </button>
        )}
        {threadOpen && thread === null && !error && <p className="tp-muted">{t('reactions.loading')}</p>}
        {shownComments.length > 0 && (
          <CommentThread
            comments={shownComments}
            busy={busy}
            hiddenReplies={hiddenReplies}
            onShowReplies={openThread}
            onLike={likeComment}
            onReply={reply}
            onDelete={(comment) => run(() => reactionsApi.deleteComment(token, trip.id, comment.id))}
            onEdit={(comment, newText) => run(() => reactionsApi.editComment(token, trip.id, comment.id, newText))}
          />
        )}
        {threadOpen && thread !== null && commentCount > 2 && (
          <button type="button" className="tp-link" onClick={() => setThreadOpen(false)}>{t('social.post_hide_comments')}</button>
        )}

        {replyTo && (
          <p className="reply-chip">
            {t('reactions.replying_to', { name: replyTo.author.username })}
            <button type="button" onClick={() => setReplyTo(null)} aria-label={t('reactions.cancel_reply')}><X size={13} /></button>
          </p>
        )}
        <form className="tp-compose" onSubmit={send}>
          <MentionInput inputRef={inputRef} tripId={trip.id} value={text} onChange={setText} maxLength={COMMENT_MAX_LENGTH}
                 onKeyDown={(e) => { if (e.key === "Escape") setReplyTo(null); }}
                 placeholder={replyTo ? t('reactions.reply_placeholder_to', { name: replyTo.author.username }) : t('social.post_add_comment')}
                 aria-label={t('social.post_add_comment')} />
          <button type="submit" disabled={busy || !text.trim()} aria-label={t('social.post_publish')}>
            <Send size={16} />
          </button>
        </form>
        {error && <p className="tp-error" role="alert">{t('reactions.failed')}</p>}
      </div>
    </article>
  );
};

export default FeedPost;
