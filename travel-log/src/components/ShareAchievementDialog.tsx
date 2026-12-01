import React, { useEffect, useState } from "react";
import { createPortal } from "react-dom";
import { Share2, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import type { Achievement } from "../services/gamificationApi";

// stejný limit hlídá backend (AchievementService.SHARE_NOTE_MAX)
export const SHARE_NOTE_MAX = 280;

interface Props {
  achievement: Achievement;
  onShare: (note: string) => Promise<void>;
  onUnshare: () => Promise<void>;
  onClose: () => void;
}

// sdílení získaného úspěchu do Aktivity s volitelným popiskem; u sdíleného úprava popisku nebo zrušení
const ShareAchievementDialog: React.FC<Props> = ({ achievement, onShare, onUnshare, onClose }) => {
  const { t } = useLanguage();
  const shared = !!achievement.sharedAt;
  const [note, setNote] = useState(achievement.shareNote ?? "");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    return () => document.removeEventListener("keydown", onKey);
  }, [onClose]);

  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setFailed(false);
    try {
      await action();
      onClose();
    } catch {
      setFailed(true);
    } finally {
      setBusy(false);
    }
  };

  return createPortal(
    <div className="share-dialog-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="share-dialog" role="dialog" aria-modal="true" aria-labelledby="share-dialog-title">
        <button type="button" className="share-dialog-close" onClick={onClose} aria-label={t('trip_detail.close')}><X size={18} /></button>
        <span className="share-dialog-icon"
              dangerouslySetInnerHTML={{ __html: achievementIcons[achievement.code] ?? fallbackAchievementIcon }} />
        <h2 id="share-dialog-title">{t(`achievements.${achievement.code}.title`)}</h2>
        <p className="share-dialog-hint">{t(shared ? 'achievements_ui.share_shared_hint' : 'achievements_ui.share_hint')}</p>
        <div className="share-dialog-note">
          <label htmlFor="share-note">{t('achievements_ui.share_note_label')}</label>
          <textarea id="share-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={SHARE_NOTE_MAX} rows={3}
                    placeholder={t('achievements_ui.share_note_placeholder')} autoFocus />
          <small>{note.length} / {SHARE_NOTE_MAX}</small>
        </div>
        {failed && <p className="share-dialog-error" role="alert">{t('social.action_failed')}</p>}
        <div className="share-dialog-actions">
          {shared && (
            <button type="button" className="btn btn-ghost share-dialog-unshare" disabled={busy} onClick={() => run(onUnshare)}>
              {t('achievements_ui.unshare')}
            </button>
          )}
          <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => onShare(note.trim()))}>
            <Share2 size={16} /> {t(shared ? 'achievements_ui.share_save' : 'achievements_ui.share_confirm')}
          </button>
        </div>
      </div>
    </div>,
    document.body,
  );
};

export default ShareAchievementDialog;
