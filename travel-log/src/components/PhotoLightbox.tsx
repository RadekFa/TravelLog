import React, { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, Trash2, X } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import ConfirmPopover from "./ConfirmPopover";
import type { TripPhoto } from "../context/TripContext";
import { API_URL } from "../config/api";
import "../styles/componentsStyles/PhotoLightbox.scss";

interface Props {
  photos: TripPhoto[];
  index: number;
  onIndexChange: (index: number) => void;
  onClose: () => void;
  // bez těchto akcí se fotky jen prohlížejí (cesty jiných cestovatelů)
  onSaveCaption?: (photoId: number, caption: string) => Promise<void>;
  onDelete?: (photoId: number) => Promise<void>;
}

// zvětšené zobrazení fotky s popiskem, přepínáním mezi fotkami a smazáním
const PhotoLightbox: React.FC<Props> = ({ photos, index, onIndexChange, onClose, onSaveCaption, onDelete }) => {
  const { t } = useLanguage();
  const photo = photos[index];
  const [caption, setCaption] = useState(photo.caption ?? "");
  const [shownPhotoId, setShownPhotoId] = useState(photo.id);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  // při přepnutí na jinou fotku převezmeme její popisek
  if (photo.id !== shownPhotoId) {
    setShownPhotoId(photo.id);
    setCaption(photo.caption ?? "");
    setError("");
  }

  const hasPrevious = index > 0;
  const hasNext = index < photos.length - 1;

  useEffect(() => {
    const handleKey = (e: KeyboardEvent) => {
      // šipky nepřepínají fotku, když uživatel píše popisek
      if (e.target instanceof HTMLInputElement) return;
      if (e.key === "Escape") onClose();
      if (e.key === "ArrowLeft" && hasPrevious) onIndexChange(index - 1);
      if (e.key === "ArrowRight" && hasNext) onIndexChange(index + 1);
    };
    window.addEventListener("keydown", handleKey);
    return () => window.removeEventListener("keydown", handleKey);
  }, [index, hasPrevious, hasNext, onClose, onIndexChange]);

  const saveCaption = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!onSaveCaption) return;
    setBusy(true);
    setError("");
    try {
      await onSaveCaption(photo.id, caption);
    } catch {
      setError(t('trip_detail.caption_failed'));
    } finally {
      setBusy(false);
    }
  };

  const deletePhoto = async () => {
    if (!onDelete) return;
    setBusy(true);
    setError("");
    try {
      await onDelete(photo.id);
    } catch {
      setError(t('trip_detail.delete_failed'));
      setBusy(false);
    }
  };

  return (
    <div className="lightbox-overlay" onClick={onClose} role="dialog" aria-modal="true" aria-label={t('trip_detail.photos_title')}>
      <div className="lightbox-content" onClick={(e) => e.stopPropagation()}>
        <button className="lightbox-close" onClick={onClose} aria-label={t('trip_detail.close')}>
          <X size={22} />
        </button>

        <div className="lightbox-image-wrapper">
          {hasPrevious && (
            <button className="lightbox-nav previous" onClick={() => onIndexChange(index - 1)} aria-label={t('trip_detail.previous')}>
              <ChevronLeft size={28} />
            </button>
          )}
          {photo.video
            ? <video key={photo.id} src={`${API_URL}${photo.url}`} controls autoPlay playsInline aria-label={photo.caption || t('trip_detail.video_alt')} />
            : <img src={`${API_URL}${photo.url}`} alt={photo.caption || t('trip_detail.photo_alt')} />}
          {hasNext && (
            <button className="lightbox-nav next" onClick={() => onIndexChange(index + 1)} aria-label={t('trip_detail.next')}>
              <ChevronRight size={28} />
            </button>
          )}
        </div>

        <div className="lightbox-footer">
          <span className="lightbox-position">
            {t('trip_detail.photo_position', { current: index + 1, total: photos.length })}
          </span>

          {!onSaveCaption && photo.caption && <p className="lightbox-caption-text">{photo.caption}</p>}

          {onSaveCaption && <form className="lightbox-caption-form" onSubmit={saveCaption}>
            <input
              type="text"
              value={caption}
              maxLength={255}
              onChange={(e) => setCaption(e.target.value)}
              placeholder={t('trip_detail.caption_placeholder')}
              aria-label={t('trip_detail.caption_placeholder')}
            />
            <button type="submit" disabled={busy || caption === (photo.caption ?? "")}>
              {t('trip_detail.save_caption')}
            </button>
          </form>}

          {onDelete && (
            <ConfirmPopover
              message={t('trip_detail.delete_photo_confirm')} confirmLabel={t('trip_detail.yes')} cancelLabel={t('trip_detail.no')}
              align="end" onConfirm={deletePhoto}
              renderTrigger={(toggle, open) => (
                <button className="lightbox-delete" onClick={toggle} aria-expanded={open} disabled={busy}
                        aria-label={t('trip_detail.delete_photo')} title={t('trip_detail.delete_photo')}>
                  <Trash2 size={18} />
                </button>
              )}
            />
          )}
        </div>

        {error && <p className="lightbox-error">{error}</p>}
      </div>
    </div>
  );
};

export default PhotoLightbox;
