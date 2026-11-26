import React, { useEffect, useState } from "react";
import { Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { adminApi, type ModerationNote, type ModerationPhoto, type PageResponse } from "../services/adminApi";
import { API_URL } from "../config/api";
import "../styles/componentsStyles/AdminPanels.scss";

// stránkovaný seznam s tlačítkem "Načíst další"
const usePaged = <T,>(load: (page: number) => Promise<PageResponse<T>>) => {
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
      .catch((error) => console.error("Moderation load failed:", error))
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
  const photos = usePaged<ModerationPhoto>((page) => adminApi.photos(token, page));
  const notes = usePaged<ModerationNote>((page) => adminApi.notes(token, page));
  // položka čekající na potvrzení odstranění, např. "photo-12" nebo "note-7"
  const [confirming, setConfirming] = useState<string | null>(null);

  const formatDate = (date: string) => new Date(date).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });

  const run = async (action: () => Promise<void>, onDone: () => void) => {
    try {
      await action();
      onDone();
    } catch (error) {
      console.error("Moderation action failed:", error);
      showAlert(t('admin.moderation_failed'), 'error');
    } finally {
      setConfirming(null);
    }
  };

  const confirmButtons = (onConfirm: () => void) => (
    <span className="admin-confirm">
      <button className="admin-btn danger" onClick={onConfirm}>{t('admin.yes')}</button>
      <button className="admin-btn" onClick={() => setConfirming(null)}>{t('admin.no')}</button>
    </span>
  );

  return (
    <div className="admin-moderation">
      <p className="admin-panel-hint">{t('admin.moderation_hint')}</p>

      <div className="admin-panel">
        <h3>{t('admin.moderation_photos_title')}</h3>
        {!photos.loading && photos.items.length === 0 && <p className="admin-panel-empty">{t('admin.moderation_empty_photos')}</p>}
        <div className="moderation-photo-grid">
          {photos.items.map((photo) => (
            <figure key={photo.id} className="moderation-photo">
              <a href={`${API_URL}${photo.url}`} target="_blank" rel="noreferrer">
                <img src={`${API_URL}${photo.url}`} alt={photo.caption ?? ""} loading="lazy" />
              </a>
              <figcaption>
                <strong>{photo.owner.username}</strong> · {t(`countries.${photo.countryCode}`)}
                <span>{formatDate(photo.createdAt)}</span>
                {photo.caption && <em>{photo.caption}</em>}
              </figcaption>
              {confirming === `photo-${photo.id}` ? (
                <div className="moderation-actions">
                  {t('admin.delete_photo_confirm')}
                  {confirmButtons(() => run(() => adminApi.deletePhoto(token, photo.id),
                    () => photos.setItems((items) => items.filter((p) => p.id !== photo.id))))}
                </div>
              ) : (
                <button className="admin-btn danger-outline" onClick={() => setConfirming(`photo-${photo.id}`)}>
                  <Trash2 size={14} /> {t('admin.delete_photo')}
                </button>
              )}
            </figure>
          ))}
        </div>
        {photos.hasMore && <button className="admin-btn load-more" onClick={photos.loadMore}>{t('admin.load_more')}</button>}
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
              {confirming === `note-${note.tripId}` ? (
                <div className="moderation-actions">
                  {t('admin.clear_note_confirm')}
                  {confirmButtons(() => run(() => adminApi.clearNote(token, note.tripId),
                    () => notes.setItems((items) => items.filter((n) => n.tripId !== note.tripId))))}
                </div>
              ) : (
                <button className="admin-btn danger-outline" onClick={() => setConfirming(`note-${note.tripId}`)}>
                  <Trash2 size={14} /> {t('admin.clear_note')}
                </button>
              )}
            </li>
          ))}
        </ul>
        {notes.hasMore && <button className="admin-btn load-more" onClick={notes.loadMore}>{t('admin.load_more')}</button>}
      </div>
    </div>
  );
};

export default AdminModeration;
