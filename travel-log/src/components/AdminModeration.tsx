import React, { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { adminApi, type ModerationNote, type ModerationPhoto, type PageResponse } from "../services/adminApi";
import ConfirmPopover from './ConfirmPopover';
import MediaThumb from "./MediaThumb";
import { API_URL } from "../config/api";
import "../styles/componentsStyles/AdminPanels.scss";

// stránkovaný seznam s tlačítkem "Načíst další"
const usePaged = <T,>(load: (page: number) => Promise<PageResponse<T>>, onError: () => void) => {
  const [items, setItems] = useState<T[]>([]);
  const [page, setPage] = useState(0);
  const [totalPages, setTotalPages] = useState(0);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    let ignore = false;
    load(page)
      .then((result) => {
        if (ignore) return;
        setItems((prev) => (page === 0 ? result.items : [...prev, ...result.items]));
        setTotalPages(result.totalPages);
      })
      .catch(() => { if (!ignore) onError(); })
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [page]);

  return { items, setItems, hasMore: page + 1 < totalPages, loadMore: () => setPage((p) => p + 1), loading };
};

// moderace obsahu: nejnovější fotky a poznámky všech uživatelů s možností odstranění
const AdminModeration: React.FC = () => {
  const { token } = useAuth();
  const { t, lang } = useLanguage();
  const { showAlert } = useAlertToast();
  const loadFailed = () => showAlert(t('common.load_failed'), 'error');
  const photos = usePaged<ModerationPhoto>((page) => adminApi.photos(token, page), loadFailed);
  const notes = usePaged<ModerationNote>((page) => adminApi.notes(token, page), loadFailed);

  const formatDate = (date: string) => new Date(date).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });

  const run = async (action: () => Promise<void>, onDone: () => void) => {
    try {
      await action();
      onDone();
    } catch (error) {
      console.error("Moderation action failed:", error);
      showAlert(t('admin.moderation_failed'), 'error');
    }
  };

  return (
    <div className="admin-moderation">
      <p className="admin-panel-hint">{t('admin.moderation_hint')}</p>

      <div className="admin-panel">
        <h3>{t('admin.moderation_photos_title')}</h3>
        {!photos.loading && photos.items.length === 0 && <p className="admin-panel-empty">{t('admin.moderation_empty_photos')}</p>}
        <div className="moderation-photo-grid">
          {photos.items.map((photo) => (
            <figure key={photo.id} className="moderation-photo">
              <a href={`${API_URL}${photo.url}`} target="_blank" rel="noreferrer"
                 aria-label={t('admin.open_photo', { name: photo.owner.username })}>
                <MediaThumb photo={{ ...photo, entryId: null }} alt={photo.caption ?? ""} />
              </a>
              <figcaption>
                {/* autor a stát na jednom řádku (popisek je sloupec) */}
                <div><strong>{photo.owner.username}</strong> · {t(`countries.${photo.countryCode}`)}</div>
                <span>{formatDate(photo.createdAt)}</span>
                {photo.caption && <em>{photo.caption}</em>}
              </figcaption>
              <ConfirmPopover
                message={t('admin.delete_photo_confirm')} confirmLabel={t('common.yes')} cancelLabel={t('common.no')} align="start"
                onConfirm={() => run(() => adminApi.deletePhoto(token, photo.id),
                  () => photos.setItems((items) => items.filter((p) => p.id !== photo.id)))}
                renderTrigger={(toggle, open) => (
                  <button className="btn btn-danger btn-sm" aria-expanded={open} onClick={toggle}>
                    <Trash2 size={14} /> {t('admin.delete_photo')}
                  </button>
                )}
              />
            </figure>
          ))}
        </div>
        {photos.hasMore && <div className="admin-more"><button className="btn btn-secondary" onClick={photos.loadMore}>{t('admin.load_more')}</button></div>}
      </div>

      <div className="admin-panel">
        <h3>{t('admin.moderation_notes_title')}</h3>
        {!notes.loading && notes.items.length === 0 && <p className="admin-panel-empty">{t('admin.moderation_empty_notes')}</p>}
        <ul className="moderation-notes">
          {notes.items.map((note) => (
            <li key={note.tripId}>
              <div className="moderation-note-meta">
                <strong>{note.owner.username}</strong> · {t(`countries.${note.countryCode}`)} · {formatDate(note.createdAt)}
              </div>
              <p>{note.note}</p>
              <ConfirmPopover
                message={t('admin.clear_note_confirm')} confirmLabel={t('common.yes')} cancelLabel={t('common.no')} align="start"
                onConfirm={() => run(() => adminApi.clearNote(token, note.tripId),
                  () => notes.setItems((items) => items.filter((n) => n.tripId !== note.tripId)))}
                renderTrigger={(toggle, open) => (
                  <button className="btn btn-danger btn-sm" aria-expanded={open} onClick={toggle}>
                    <Trash2 size={14} /> {t('admin.clear_note')}
                  </button>
                )}
              />
            </li>
          ))}
        </ul>
        {notes.hasMore && <div className="admin-more"><button className="btn btn-secondary" onClick={notes.loadMore}>{t('admin.load_more')}</button></div>}
      </div>
    </div>
  );
};

export default AdminModeration;
