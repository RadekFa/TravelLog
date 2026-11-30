import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Heart, MessageCircle, Send } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { COMMENT_MAX_LENGTH, reactionsApi, type TripReactions as Reactions } from "../services/reactionsApi";
import PersonAvatar from "./PersonAvatar";
import { CommentActions, CommentEditForm } from "./CommentControls";
import "../styles/componentsStyles/TripReactions.scss";

interface Props {
  tripId: number;
  // feed: kompaktní řádek s tlačítky, vlákno se rozbalí; full: karta v detailu cesty, načte se hned
  variant?: 'feed' | 'full';
  // počty z feedu, aby tlačítka ukázala čísla ještě před načtením detailu
  initialLikes?: number;
  initialComments?: number;
  initialLiked?: boolean;
}

// lajky a komentáře u cesty
const TripReactions: React.FC<Props> = ({ tripId, variant = 'feed', initialLikes = 0, initialComments = 0, initialLiked = false }) => {
  const { token } = useAuth();
  const { t, plural, lang } = useLanguage();
  const { showAchievement } = useAchievementToast();
  const [data, setData] = useState<Reactions | null>(null);
  const [open, setOpen] = useState(variant === 'full');
  const [text, setText] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);
  const [pop, setPop] = useState(0);
  const [editingId, setEditingId] = useState<number | null>(null);

  // vlákno se načte až při rozbalení (ve feedu) nebo hned (v detailu cesty)
  useEffect(() => {
    if (!open || data) return;
    let ignore = false;
    reactionsApi.get(token, tripId)
      .then((result) => { if (!ignore) setData(result); })
      .catch(() => { if (!ignore) setError(true); });
    return () => { ignore = true; };
  }, [open, data, token, tripId]);

  const likes = data?.likes ?? initialLikes;
  const liked = data?.likedByMe ?? initialLiked;
  const commentCount = data?.comments.length ?? initialComments;

  const run = async (action: () => Promise<Reactions>) => {
    setBusy(true);
    setError(false);
    try {
      const result = await action();
      setData(result);
      result.newlyUnlocked.forEach((achievement) => showAchievement({
        code: achievement.code,
        title: t(`achievements.${achievement.code}.title`),
        svgIcon: achievementIcons[achievement.code] ?? fallbackAchievementIcon,
      }));
      return true;
    } catch {
      setError(true);
      return false;
    } finally {
      setBusy(false);
    }
  };

  const toggleLike = () => {
    if (!liked) setPop(Date.now());
    run(() => liked ? reactionsApi.unlike(token, tripId) : reactionsApi.like(token, tripId));
  };

  const send = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!text.trim()) return;
    if (await run(() => reactionsApi.comment(token, tripId, text.trim()))) setText("");
  };

  const mine = data?.mine ?? false;
  const timeOf = (date: string) => new Date(date).toLocaleDateString(lang, { day: 'numeric', month: 'short' });

  return (
    <div className={`trip-reactions variant-${variant}`}>
      {variant === 'full' && <h2>{t('reactions.title')}</h2>}

      <div className="reaction-bar">
        {!(variant === 'full' && mine) && (
          <button type="button" className={`reaction-button like${liked ? ' active' : ''}`} onClick={toggleLike}
                  disabled={busy || mine} aria-pressed={liked} aria-label={liked ? t('reactions.unlike') : t('reactions.like')}>
            <span className="reaction-heart">
              <Heart size={17} />
              {pop > 0 && <span key={pop} className="reaction-burst" aria-hidden="true" />}
            </span>
            <span>{likes}</span>
          </button>
        )}
        {variant === 'feed' && (
          <button type="button" className={`reaction-button${open ? ' active-soft' : ''}`} onClick={() => setOpen(!open)}
                  aria-expanded={open} aria-label={t('reactions.comments_toggle')}>
            <MessageCircle size={17} />
            <span>{commentCount}</span>
          </button>
        )}
        {data && data.likers.length > 0 && (
          <span className="reaction-likers">
            <span className="reaction-avatars" aria-hidden="true">
              {data.likers.slice(0, 3).map((person) => <PersonAvatar key={person.id} person={person} size={22} />)}
            </span>
            {data.likers.length === 1
              ? t('reactions.liked_by_one', { name: data.likers[0].username })
              : plural('reactions.liked_by_many', data.likes - 1, { name: data.likers[0].username })}
          </span>
        )}
      </div>

      {open && (
        <div className="reaction-thread">
          {data === null && !error && <p className="reaction-empty">{t('reactions.loading')}</p>}
          {data && data.comments.length === 0 && (
            <p className="reaction-empty">{mine ? t('reactions.empty_mine') : t('reactions.empty')}</p>
          )}
          {data && data.comments.length > 0 && (
            <ul className="reaction-comments">
              {data.comments.map((comment) => (
                <li key={comment.id}>
                  <Link to={`/users/${comment.author.id}`}><PersonAvatar person={comment.author} size={30} /></Link>
                  {editingId === comment.id ? (
                    <CommentEditForm initial={comment.text} busy={busy} onCancel={() => setEditingId(null)}
                                     onSave={async (newText) => {
                                       if (await run(() => reactionsApi.editComment(token, tripId, comment.id, newText))) setEditingId(null);
                                     }} />
                  ) : (
                    <>
                      <div className="reaction-bubble">
                        <p>
                          <Link to={`/users/${comment.author.id}`} className="reaction-author">{comment.author.username}</Link>
                          <span className="reaction-time">
                            {timeOf(comment.createdAt)}{comment.edited && <> · {t('reactions.edited')}</>}
                          </span>
                        </p>
                        <p className="reaction-text">{comment.text}</p>
                      </div>
                      <CommentActions canEdit={!!comment.canEdit} canDelete={comment.canDelete} busy={busy}
                                      onEdit={() => setEditingId(comment.id)}
                                      onDelete={() => run(() => reactionsApi.deleteComment(token, tripId, comment.id))} />
                    </>
                  )}
                </li>
              ))}
            </ul>
          )}
          <form className="reaction-form" onSubmit={send}>
            <input className="input" value={text} onChange={(e) => setText(e.target.value)} maxLength={COMMENT_MAX_LENGTH}
                   placeholder={mine ? t('reactions.reply_placeholder') : t('reactions.comment_placeholder')}
                   aria-label={t('reactions.comment_placeholder')} />
            <button type="submit" className="icon-btn icon-btn-accent" disabled={busy || !text.trim()} aria-label={t('reactions.send')}>
              <Send size={17} />
            </button>
          </form>
          {error && <p className="reaction-error" role="alert">{t('reactions.failed')}</p>}
        </div>
      )}
    </div>
  );
};

export default TripReactions;
