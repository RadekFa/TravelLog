import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { Ban, Check, ExternalLink, Flag, Lock, Mail, MessageSquare, Plane, Trash2 } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { adminApi } from "../services/adminApi";
import { reportsApi, type ReportAction, type ReportedItem } from "../services/reportsApi";
import { countryFlag } from "../utils/countryAssets";
import { timeAgo } from "../utils/timeAgo";
import { API_URL } from "../config/api";
import ConfirmPopover from "./ConfirmPopover";
import MediaThumb from "./MediaThumb";
import "../styles/componentsStyles/AdminPanels.scss";

const itemKey = (item: ReportedItem) => `${item.targetType}-${item.targetId}`;

const ReportCard: React.FC<{ item: ReportedItem; onResolve: (item: ReportedItem, action: ReportAction) => Promise<void>;
  onPhotoDeleted: (item: ReportedItem, photoId: number) => void }> = ({ item, onResolve, onPhotoDeleted }) => {
  const { token } = useAuth();
  const { t, lang } = useLanguage();
  const { showAlert } = useAlertToast();
  const [busy, setBusy] = useState(false);
  const comment = item.targetType === "COMMENT";
  const message = item.targetType === "MESSAGE";
  const Icon = message ? Mail : comment ? MessageSquare : Plane;

  const resolve = async (action: ReportAction) => {
    setBusy(true);
    try {
      await onResolve(item, action);
    } finally {
      setBusy(false);
    }
  };

  const deletePhoto = async (photoId: number) => {
    try {
      await adminApi.deletePhoto(token, photoId);
      onPhotoDeleted(item, photoId);
    } catch {
      showAlert(t("admin.moderation_failed"), "error");
    }
  };

  return (
    <li className={`report-card${item.resolution ? " resolved" : ""}`}>
      <header className="report-card-head">
        <span className="report-type"><Icon size={14} aria-hidden /> {t(`admin_reports.type_${item.targetType}`)}</span>
        <span className="report-where">
          {item.countryCode && <><img src={countryFlag(item.countryCode)} alt="" /> {t(`countries.${item.countryCode}`)} ·{" "}</>}
          <Link to={`/users/${item.owner.id}`}>@{item.owner.username}</Link>
          {item.ownerBlocked && <em className="report-blocked">{t("admin_reports.owner_blocked")}</em>}
        </span>
        <span className="report-count"><Flag size={13} aria-hidden /> {t("admin_reports.count", { count: item.reports })} · {timeAgo(item.lastReportedAt, lang)}</span>
      </header>

      <ul className="report-reasons">
        {Object.entries(item.reasons).map(([reason, count]) => (
          <li key={reason}>{t(`report.reason_${reason}`)}{count && count > 1 ? ` ×${count}` : ""}</li>
        ))}
      </ul>

      <div className="report-content">
        {!item.exists ? <p className="report-missing">{t("admin_reports.missing")}</p>
          : item.text ? <blockquote>{item.text}</blockquote>
          : !message && <p className="report-missing">{t("admin_reports.no_note")}</p>}
        {item.photos.length > 0 && (
          <ul className="report-photos">
            {item.photos.map((photo) => (
              <li key={photo.id}>
                <a href={`${API_URL}${photo.url}`} target="_blank" rel="noreferrer" aria-label={t('admin.open_photo', { name: item.owner.username })}>
                  <MediaThumb photo={{ ...photo, caption: null, createdAt: "", entryId: null }} alt="" />
                </a>
                {/* obrázek zprávy se maže jen celou zprávou */}
                {!item.resolution && !message && (
                  <ConfirmPopover
                    message={t("admin.delete_photo_confirm")} confirmLabel={t("common.yes")} cancelLabel={t("common.no")} align="start"
                    onConfirm={() => deletePhoto(photo.id)}
                    renderTrigger={(toggle, open) => (
                      <button type="button" className="report-photo-delete" aria-expanded={open} onClick={toggle} aria-label={t("admin.delete_photo")}>
                        <Trash2 size={13} />
                      </button>
                    )}
                  />
                )}
              </li>
            ))}
          </ul>
        )}
      </div>

      {message && <p className="report-private"><Lock size={13} aria-hidden /> {t("admin_reports.message_private")}</p>}

      {item.details.length > 0 && (
        <ul className="report-details">
          {item.details.map((detail, i) => <li key={i}>„{detail}“</li>)}
        </ul>
      )}

      <footer className="report-card-actions">
        {item.tripId !== null && (
          <Link to={`/trips/${item.tripId}`} className="btn btn-outline btn-sm report-open-trip"><ExternalLink size={14} aria-hidden /> {t("admin_reports.open_trip")}</Link>
        )}
        {item.resolution ? (
          <span className={`report-resolution ${item.resolution.toLowerCase()}`}>
            {t(`admin_reports.resolution_${item.resolution}`)} · {item.resolvedBy ?? "—"} · {item.resolvedAt && timeAgo(item.resolvedAt, lang)}
          </span>
        ) : (
          <>
            <button type="button" className="btn btn-outline btn-sm" disabled={busy} onClick={() => resolve("KEEP")}>
              <Check size={14} aria-hidden /> {t("admin_reports.keep")}
            </button>
            {item.exists && (comment || message || item.text) && (
              <button type="button" className="btn btn-danger btn-sm" disabled={busy} onClick={() => resolve("REMOVE")}>
                <Trash2 size={14} aria-hidden /> {t(`admin_reports.remove_${item.targetType}`)}
              </button>
            )}
            {item.canBlock && (
              <ConfirmPopover
                message={t("admin_reports.block_confirm", { name: item.owner.username })} confirmLabel={t("common.yes")} cancelLabel={t("common.no")}
                onConfirm={() => resolve("BLOCK_USER")}
                renderTrigger={(toggle, open) => (
                  <button type="button" className="btn btn-danger-solid btn-sm" aria-expanded={open} onClick={toggle} disabled={busy}>
                    <Ban size={14} aria-hidden /> {t("admin_reports.block")}
                  </button>
                )}
              />
            )}
          </>
        )}
      </footer>
    </li>
  );
};

// nahlášený obsah: fronta k vyřízení (nejvíc nahlášené nahoře) a nedávno vyřízené
const AdminReports: React.FC<{ onCountChange?: (open: number) => void }> = ({ onCountChange }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const { showAlert } = useAlertToast();
  const [resolved, setResolved] = useState(false);
  const [items, setItems] = useState<ReportedItem[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let ignore = false;
    reportsApi.list(token, resolved)
      .then((data) => {
        if (ignore) return;
        setItems(data);
        setFailed(false);
        if (!resolved) onCountChange?.(data.length);
      })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token, resolved, onCountChange]);

  const switchTo = (value: boolean) => {
    setItems(null);
    setResolved(value);
  };

  const resolve = async (item: ReportedItem, action: ReportAction) => {
    try {
      await reportsApi.resolve(token, item.targetType, item.targetId, action);
      const rest = (items ?? []).filter((i) => itemKey(i) !== itemKey(item));
      setItems(rest);
      onCountChange?.(rest.length);
      showAlert(t(`admin_reports.done_${action}`), "success");
    } catch {
      showAlert(t("admin.moderation_failed"), "error");
    }
  };

  const photoDeleted = (item: ReportedItem, photoId: number) => setItems((current) => (current ?? []).map((i) =>
    itemKey(i) === itemKey(item) ? { ...i, photos: i.photos.filter((p) => p.id !== photoId) } : i));

  return (
    <div className="admin-reports">
      <div className="admin-reports-bar">
        <p className="admin-panel-hint">{t("admin_reports.hint")}</p>
        <div className="segmented" role="group" aria-label={t("admin_reports.filter")}>
          <button type="button" className={!resolved ? "active" : ""} aria-pressed={!resolved} onClick={() => switchTo(false)}>{t("admin_reports.open")}</button>
          <button type="button" className={resolved ? "active" : ""} aria-pressed={resolved} onClick={() => switchTo(true)}>{t("admin_reports.resolved")}</button>
        </div>
      </div>
      {failed && <p className="admin-panel-empty">{t("admin.moderation_failed")}</p>}
      {!failed && items === null && <p className="admin-panel-empty">{t("social.loading")}</p>}
      {items !== null && items.length === 0 && (
        <p className="admin-panel admin-panel-empty report-empty"><Check size={18} aria-hidden /> {t(resolved ? "admin_reports.empty_resolved" : "admin_reports.empty")}</p>
      )}
      {items !== null && items.length > 0 && (
        <ul className="report-list">
          {items.map((item) => <ReportCard key={itemKey(item)} item={item} onResolve={resolve} onPhotoDeleted={photoDeleted} />)}
        </ul>
      )}
    </div>
  );
};

export default AdminReports;
