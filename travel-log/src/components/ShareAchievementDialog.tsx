import React, { useState } from "react";
import { Share2, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import Modal from "./Modal";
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

  return (
    <Modal onClose={onClose} labelledBy="share-achievement-title" className="dialog">
      <button type="button" className="dialog-close" onClick={onClose} aria-label={t('trip_detail.close')}><X size={18} /></button>
      <span className="dialog-icon"
            dangerouslySetInnerHTML={{ __html: achievementIcons[achievement.code] ?? fallbackAchievementIcon }} />
      <h2 id="share-achievement-title">{t(`achievements.${achievement.code}.title`)}</h2>
      <p className="dialog-hint">{t(shared ? 'achievements_ui.share_shared_hint' : 'achievements_ui.share_hint')}</p>
      <div className="dialog-note">
        <label htmlFor="share-note">{t('achievements_ui.share_note_label')}</label>
        <textarea id="share-note" className="input" value={note} onChange={(e) => setNote(e.target.value)} maxLength={SHARE_NOTE_MAX} rows={3}
                  placeholder={t('achievements_ui.share_note_placeholder')} autoFocus />
        <small>{note.length} / {SHARE_NOTE_MAX}</small>
      </div>
      {failed && <p className="dialog-error" role="alert">{t('social.action_failed')}</p>}
      <div className="dialog-actions">
        {shared && (
          <button type="button" className="btn btn-danger dialog-secondary" disabled={busy} onClick={() => run(onUnshare)}>
            {t('achievements_ui.unshare')}
          </button>
        )}
        <button type="button" className="btn btn-primary" disabled={busy} onClick={() => run(() => onShare(note.trim()))}>
          <Share2 size={16} /> {t(shared ? 'achievements_ui.share_save' : 'achievements_ui.share_confirm')}
        </button>
      </div>
    </Modal>
  );
};

export default ShareAchievementDialog;
