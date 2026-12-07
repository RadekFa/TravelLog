import React, { useState } from "react";
import { Flag, X } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { REPORT_DETAIL_MAX, REPORT_REASONS, reportsApi, type ReportReason, type ReportTargetType } from "../services/reportsApi";
// rámeček a styly dialogu jsou společné (třídy dialog-*)
import Modal from "./Modal";
import "../styles/componentsStyles/ReportDialog.scss";

interface Props {
  targetType: ReportTargetType;
  targetId: number;
  onClose: () => void;
}

// nahlášení cesty, komentáře nebo soukromé zprávy: důvod a nepovinný popis; obsah prověří administrátor
// (u zprávy uvidí jen ji, ne zbytek konverzace)
const ReportDialog: React.FC<Props> = ({ targetType, targetId, onClose }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const { showAlert } = useAlertToast();
  const [reason, setReason] = useState<ReportReason | null>(null);
  const [detail, setDetail] = useState("");
  const [busy, setBusy] = useState(false);
  const [failed, setFailed] = useState(false);

  const submit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!reason) return;
    setBusy(true);
    setFailed(false);
    try {
      await reportsApi.report(token, targetType, targetId, reason, detail.trim());
      showAlert(t("report.thanks"), "success");
      onClose();
    } catch {
      setFailed(true);
      setBusy(false);
    }
  };

  return (
    <Modal onClose={onClose} labelledBy="report-dialog-title" className="dialog report-dialog" onSubmit={submit}>
      <button type="button" className="dialog-close" onClick={onClose} aria-label={t("common.close")}><X size={18} /></button>
      <span className="report-dialog-icon"><Flag size={26} aria-hidden /></span>
      <h2 id="report-dialog-title">{t(`report.title_${targetType}`)}</h2>
      <p className="dialog-hint">{t(targetType === "MESSAGE" ? "report.hint_MESSAGE" : "report.hint")}</p>
      <fieldset className="report-reasons">
        <legend>{t("report.reason")}</legend>
        {REPORT_REASONS.map((code) => (
          <label key={code} className={reason === code ? "selected" : ""}>
            <input type="radio" name="report-reason" value={code} checked={reason === code} onChange={() => setReason(code)} />
            <span>
              <strong>{t(`report.reason_${code}`)}</strong>
              <small>{t(`report.reason_${code}_text`)}</small>
            </span>
          </label>
        ))}
      </fieldset>
      <div className="dialog-note">
        <label htmlFor="report-detail">{t("report.detail")}</label>
        <textarea id="report-detail" className="input" rows={2} maxLength={REPORT_DETAIL_MAX} value={detail}
                  onChange={(e) => setDetail(e.target.value)} placeholder={t("report.detail_placeholder")} />
      </div>
      {failed && <p className="dialog-error" role="alert">{t("report.failed")}</p>}
      <div className="dialog-actions">
        <button type="button" className="btn btn-ghost" onClick={onClose}>{t("common.cancel")}</button>
        <button type="submit" className="btn btn-danger-solid" disabled={!reason || busy}><Flag size={16} aria-hidden /> {t("report.submit")}</button>
      </div>
    </Modal>
  );
};

export default ReportDialog;
