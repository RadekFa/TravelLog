import React, { useState } from "react";
import { Link } from "react-router-dom";
import { Flag, Heart, Pencil, Trash2 } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import type { Person } from "../services/socialApi";
import { timeAgo } from "../utils/timeAgo";
import ActionMenu, { type ActionMenuItem } from "./ActionMenu";
import { CommentEditForm } from "./CommentControls";
import PersonAvatar from "./PersonAvatar";
import ReportDialog from "./ReportDialog";
import MentionText from "./MentionText";

// komentář ve vlákně (z detailu reakcí i z náhledu v Aktivitě)
export interface ThreadComment {
  id: number;
  author: Person;
  text: string;
  createdAt: string;
  canEdit?: boolean;    // autor = přihlášený uživatel
  canDelete?: boolean;
  edited?: boolean;
  parentId?: number | null;
  replyTo?: string | null;
  replyToId?: number | null;
  likes?: number;
  likedByMe?: boolean;
  mentions?: { id: number; username: string }[];
}

interface Props {
  comments: ThreadComment[];
  busy: boolean;
  onLike: (comment: ThreadComment) => void;
  onEdit: (comment: ThreadComment, text: string) => Promise<boolean>;
  onDelete: (comment: ThreadComment) => Promise<unknown>;
  onReply: (comment: ThreadComment) => void;
  // v náhledu: počet odpovědí, které nejsou načtené, a jejich zobrazení
  hiddenReplies?: Record<number, number>;
  onShowReplies?: () => void;
}

const CommentItem: React.FC<Omit<Props, "comments" | "hiddenReplies" | "onShowReplies"> & {
  comment: ThreadComment;
  editing: boolean;
  setEditing: (id: number | null) => void;
}> = ({ comment, busy, onLike, onEdit, onDelete, onReply, editing, setEditing }) => {
  const { t, lang } = useLanguage();
  const mine = !!comment.canEdit;
  const likes = comment.likes ?? 0;
  const [reporting, setReporting] = useState(false);

  const menu: ActionMenuItem[] = [
    ...(comment.canEdit ? [{ key: "edit", label: t('reactions.edit'), icon: Pencil, onSelect: () => setEditing(comment.id) }] : []),
    ...(comment.canDelete ? [{
      key: "delete", label: t('reactions.delete'), icon: Trash2, danger: true, onSelect: () => onDelete(comment),
      confirm: { message: t('reactions.delete_confirm'), confirmLabel: t('reactions.delete') },
    }] : []),
    // cizí komentář jde nahlásit administrátorovi
    ...(!mine && comment.id > 0 ? [{ key: "report", label: t('report.menu_COMMENT'), icon: Flag, onSelect: () => setReporting(true) }] : []),
  ];

  return (
    <div className="citem">
      <Link to={`/users/${comment.author.id}`} className="citem-avatar" aria-label={`@${comment.author.username}`}><PersonAvatar person={comment.author} size={30} /></Link>
      <div className="citem-main">
        {editing ? (
          <CommentEditForm initial={comment.text} busy={busy} onCancel={() => setEditing(null)}
                           onSave={async (text) => { if (await onEdit(comment, text)) setEditing(null); }} />
        ) : (
          <div className={`citem-bubble${menu.length ? " has-menu" : ""}`}>
            <Link to={`/users/${comment.author.id}`} className="citem-name">{comment.author.username}</Link>
            <p className="citem-text">
              {/* „@jméno“ vede na profil toho, komu odpověď míří */}
              {comment.parentId && comment.replyTo && (comment.replyToId
                ? <><Link to={`/users/${comment.replyToId}`} className="citem-mention">@{comment.replyTo}</Link>{" "}</>
                : <span className="citem-mention">@{comment.replyTo} </span>)}
              <MentionText text={comment.text} mentions={comment.mentions} />
            </p>
            {menu.length > 0 && (
              <ActionMenu items={menu} label={t('reactions.more_actions')} className="citem-menu" iconSize={16} />
            )}
          </div>
        )}
        <div className="citem-meta">
          <time dateTime={comment.createdAt}>{timeAgo(comment.createdAt, lang)}</time>
          {comment.edited && <span>{t('reactions.edited')}</span>}
          <button type="button" className={`citem-like${comment.likedByMe ? " active" : ""}`} onClick={() => onLike(comment)}
                  disabled={busy || mine} aria-pressed={!!comment.likedByMe}
                  aria-label={comment.likedByMe ? t('reactions.unlike_comment') : t('reactions.like_comment')}
                  title={mine ? t('reactions.own_comment') : undefined}>
            <Heart size={13} /> {likes > 0 && <span>{likes}</span>}
          </button>
          <button type="button" className="citem-reply" onClick={() => onReply(comment)} disabled={busy}>
            {t('reactions.reply')}
          </button>
        </div>
      </div>
      {reporting && <ReportDialog targetType="COMMENT" targetId={comment.id} onClose={() => setReporting(false)} />}
    </div>
  );
};

// komentáře s odpověďmi do jedné úrovně: tři tečky v bublině (upravit, smazat), lajk a odpověď pod bublinou
const CommentThread: React.FC<Props> = ({ comments, hiddenReplies, onShowReplies, ...actions }) => {
  const { plural } = useLanguage();
  const [editingId, setEditingId] = useState<number | null>(null);
  const ids = new Set(comments.map((c) => c.id));
  // odpověď, jejíž komentář v seznamu není (náhled), se ukáže jako samostatný komentář
  const topLevel = comments.filter((c) => !c.parentId || !ids.has(c.parentId));
  const repliesOf = (id: number) => comments.filter((c) => c.parentId === id);

  const item = (comment: ThreadComment) => (
    <CommentItem comment={comment} editing={editingId === comment.id} setEditing={setEditingId} {...actions} />
  );

  return (
    <ul className="cthread">
      {topLevel.map((comment) => {
        const replies = repliesOf(comment.id);
        const hidden = hiddenReplies?.[comment.id] ?? 0;
        return (
          <li key={comment.id}>
            {item(comment)}
            {replies.length > 0 && (
              <ul className="cthread-replies">
                {replies.map((reply) => <li key={reply.id}>{item(reply)}</li>)}
              </ul>
            )}
            {hidden > 0 && onShowReplies && (
              <button type="button" className="cthread-more" onClick={onShowReplies}>
                {plural('reactions.view_replies', hidden)}
              </button>
            )}
          </li>
        );
      })}
    </ul>
  );
};

export default CommentThread;
