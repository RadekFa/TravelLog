import React, { useEffect, useState } from 'react';
import { Ban, CheckCircle2, KeyRound, Monitor, X } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useAlertToast } from '../context/AlertToastContext';
import { adminApi, type LoginEntry, type LoginOutcome, type PageResponse } from '../services/adminApi';
import { describeDevice } from '../utils/device';

const OUTCOME_ICON: Record<LoginOutcome, React.ReactNode> = {
  SUCCESS: <CheckCircle2 size={14} />,
  WRONG_PASSWORD: <KeyRound size={14} />,
  BLOCKED: <Ban size={14} />,
};

const OUTCOME_CHIP: Record<LoginOutcome, string> = { SUCCESS: 'chip-success', WRONG_PASSWORD: 'chip-warning', BLOCKED: 'chip-danger' };

interface Props {
  user: { id: number; username: string } | null;
  onClearUser: () => void;
}

// historie přihlášení: všechny pokusy nebo jen neúspěšné, volitelně jednoho uživatele
const AdminLogins: React.FC<Props> = ({ user, onClearUser }) => {
  const { token } = useAuth();
  const { t, lang } = useLanguage();
  const { showAlert } = useAlertToast();
  const [failedOnly, setFailedOnly] = useState(false);
  const [page, setPage] = useState(0);
  const [data, setData] = useState<PageResponse<LoginEntry> | null>(null);
  const userId = user?.id ?? null;

  useEffect(() => {
    let ignore = false;
    adminApi.logins(token, page, userId, failedOnly)
      .then((result) => {
        if (ignore) return;
        setData((current) => page > 0 && current ? { ...result, items: [...current.items, ...result.items] } : result);
      })
      .catch(() => { if (!ignore) showAlert(t('common.load_failed'), 'error'); });
    return () => { ignore = true; };
  }, [token, page, userId, failedOnly, showAlert, t]);

  const formatTime = (value: string) =>
    new Date(value).toLocaleString(lang, { day: 'numeric', month: 'short', hour: '2-digit', minute: '2-digit' });

  return (
    <section className="admin-logins">
      <div className="admin-toolbar">
        <div className="segmented" role="tablist">
          <button type="button" role="tab" aria-selected={!failedOnly} className={!failedOnly ? 'active' : ''}
                  onClick={() => { setFailedOnly(false); setPage(0); }}>{t('admin.logins_all')}</button>
          <button type="button" role="tab" aria-selected={failedOnly} className={failedOnly ? 'active' : ''}
                  onClick={() => { setFailedOnly(true); setPage(0); }}>{t('admin.logins_failed')}</button>
        </div>
        {user && (
          <button type="button" className="chip chip-accent admin-filter-chip" onClick={() => { onClearUser(); setPage(0); }}>
            @{user.username} <X size={13} />
          </button>
        )}
        {data && <span className="admin-count">{t('admin.records_count', { count: data.totalElements.toLocaleString(lang) })}</span>}
      </div>

      <p className="admin-panel-hint">{t('admin.logins_hint')}</p>

      <ul className="admin-login-list card">
        {data?.items.map((entry) => (
          <li key={entry.id}>
            <span className={`chip ${OUTCOME_CHIP[entry.outcome]}`}>{OUTCOME_ICON[entry.outcome]} {t(`admin.outcome_${entry.outcome}`)}</span>
            <strong className="admin-login-user">@{entry.user.username}</strong>
            <span className="admin-login-device"><Monitor size={14} /> {describeDevice(entry.userAgent)}</span>
            <span className="admin-login-ip">{entry.ipAddress ?? '–'}</span>
            <time dateTime={entry.createdAt}>{formatTime(entry.createdAt)}</time>
          </li>
        ))}
        {data && data.items.length === 0 && <li className="admin-panel-empty">{t('admin.logins_empty')}</li>}
      </ul>

      {data && data.page + 1 < data.totalPages && (
        <div className="admin-more">
          <button className="btn btn-secondary" onClick={() => setPage(page + 1)}>{t('admin.load_more')}</button>
        </div>
      )}
    </section>
  );
};

export default AdminLogins;
