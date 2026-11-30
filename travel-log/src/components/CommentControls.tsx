import React, { useState } from "react";
import { Check, Pencil, Trash2, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { COMMENT_MAX_LENGTH } from "../services/reactionsApi";
import ConfirmPopover from "./ConfirmPopover";

// akce u komentáře: úprava (jen autor) a smazání s potvrzením (autor, vlastník cesty, administrátor)
export const CommentActions: React.FC<{
  canEdit: boolean;
  canDelete: boolean;
  busy: boolean;
  onEdit: () => void;
  onDelete: () => Promise<unknown> | void;
}> = ({ canEdit, canDelete, busy, onEdit, onDelete }) => {
  const { t } = useLanguage();
  if (!canEdit && !canDelete) return null;
  return (
    <span className="comment-actions">
      {canEdit && (
        <button type="button" className="comment-action" onClick={onEdit} disabled={busy} aria-label={t('reactions.edit_comment')}>
          <Pencil size={13} />
        </button>
      )}
      {canDelete && (
        <ConfirmPopover
          message={t('reactions.delete_confirm')} confirmLabel={t('trip_detail.yes')} cancelLabel={t('trip_detail.no')}
          align="end" onConfirm={onDelete}
          renderTrigger={(toggle, open) => (
            <button type="button" className="comment-action danger" onClick={toggle} aria-expanded={open} disabled={busy}
                    aria-label={t('reactions.delete_comment')}>
              <Trash2 size={13} />
            </button>
          )}
        />
      )}
    </span>
  );
};

// úprava komentáře přímo na jeho místě; Escape úpravu zruší
export const CommentEditForm: React.FC<{
  initial: string;
  busy: boolean;
  onSave: (text: string) => void;
  onCancel: () => void;
}> = ({ initial, busy, onSave, onCancel }) => {
  const { t } = useLanguage();
  const [text, setText] = useState(initial);
  const unchanged = text.trim() === initial.trim();
  return (
    <form className="comment-edit" onSubmit={(e) => { e.preventDefault(); if (text.trim() && !unchanged) onSave(text.trim()); }}>
      <input value={text} onChange={(e) => setText(e.target.value)} maxLength={COMMENT_MAX_LENGTH} autoFocus
             aria-label={t('reactions.edit_comment')} onKeyDown={(e) => { if (e.key === "Escape") onCancel(); }} />
      <button type="submit" className="comment-action confirm" disabled={busy || !text.trim() || unchanged} aria-label={t('reactions.save_edit')}>
        <Check size={14} strokeWidth={3} />
      </button>
      <button type="button" className="comment-action" onClick={onCancel} aria-label={t('reactions.cancel_edit')}>
        <X size={14} />
      </button>
    </form>
  );
};
