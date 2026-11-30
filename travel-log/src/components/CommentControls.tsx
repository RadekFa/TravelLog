import React, { useState } from "react";
import { Check, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { COMMENT_MAX_LENGTH } from "../services/reactionsApi";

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
