import React, { useEffect, useState } from 'react';
import { Ban, Crown, History, Search, ShieldMinus, ShieldPlus, Trash2, UserCheck } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useAlertToast } from '../context/AlertToastContext';
import { adminApi, type AdminUserRow, type PageResponse, type UserStatusFilter } from '../services/adminApi';
import { initialsAvatar } from '../utils/avatar';
import ConfirmPopover from './ConfirmPopover';

// správa uživatelů: hledání, blokace, role, smazání a přechod na historii přihlášení
const AdminUsers: React.FC<{ onShowLogins: (user: { id: number; username: string }) => void }> = ({ onShowLogins }) => {
  const { token, user: me } = useAuth();
  const { t, lang, plural } = useLanguage();
  const { showAlert } = useAlertToast();
  const [query, setQuery] = useState('');
  const [debounced, setDebounced] = useState('');
  const [status, setStatus] = useState<UserStatusFilter>('all');
  const [data, setData] = useState<PageResponse<AdminUserRow> | null>(null);
  const [page, setPage] = useState(0);
  const [reloadKey, setReloadKey] = useState(0);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    const timer = setTimeout(() => setDebounced(query.trim()), 300);
    return () => clearTimeout(timer);
  }, [query]);

  useEffect(() => {
    let ignore = false;
    adminApi.users(token, debounced, status, page)
      .then((result) => {
        if (ignore) return;
        // další stránka se připojí za již načtené uživatele
        setData((current) => page > 0 && current ? { ...result, items: [...current.items, ...result.items] } : result);
      })
      .catch(() => { if (!ignore) showAlert(t('common.load_failed'), 'error'); });
    return () => { ignore = true; };
  }, [token, debounced, status, page, reloadKey, showAlert, t]);

  const reload = () => { setPage(0); setReloadKey((key) => key + 1); };

  const run = async (action: () => Promise<unknown>, success: string) => {
    setBusy(true);
    try {
      await action();
      showAlert(success, 'success');
      reload();
    } catch (error) {
      console.error('Admin action failed:', error);
      showAlert(t('admin.moderation_failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const formatDate = (value: string | null) => value
    ? new Date(value).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' })
    : t('admin.never');

  const statusTabs: { key: UserStatusFilter; label: string }[] = [
    { key: 'all', label: t('admin.filter_all') },
    { key: 'blocked', label: t('admin.filter_blocked') },
    { key: 'admins', label: t('admin.filter_admins') },
  ];

  return (
    <section className="admin-users">
      <div className="admin-toolbar">
        <label className="search-field">
          <Search size={18} />
          <input className="input" type="search" placeholder={t('admin.search_placeholder')} value={query}
                 onChange={(e) => { setQuery(e.target.value); setPage(0); }} aria-label={t('admin.search_placeholder')} />
        </label>
        <div className="segmented" role="tablist">
          {statusTabs.map((tab) => (
            <button key={tab.key} type="button" role="tab" aria-selected={status === tab.key}
                    className={status === tab.key ? 'active' : ''} onClick={() => { setStatus(tab.key); setPage(0); }}>
              {tab.label}
            </button>
          ))}
        </div>
        {data && <span className="admin-count">{t('admin.showing_count', { count: data.totalElements })}</span>}
      </div>

      <ul className="admin-user-list card">
        {data?.items.map((u) => {
          const isMe = u.id === me?.id;
          const isAdmin = u.role === 'ROLE_ADMIN';
          return (
            <li key={u.id} className={`admin-user-row${u.blockedAt ? ' blocked' : ''}`}>
              <img className="admin-user-avatar" src={initialsAvatar(u.fullName || u.username)} alt="" />
              <div className="admin-user-main">
                <div className="admin-user-name">
                  <strong>{u.fullName || u.username}</strong>
                  {isAdmin && <span className="chip chip-accent"><Crown size={12} /> {t('admin.role_admin')}</span>}
                  {u.blockedAt && <span className="chip chip-danger"><Ban size={12} /> {t('admin.status_blocked')}</span>}
                  {isMe && <span className="chip">{t('gamification.you')}</span>}
                </div>
                <span className="admin-user-sub">@{u.username} · {u.email}</span>
              </div>
              <div className="admin-user-stats">
                <span>{plural('gamification.countries', u.countries)}</span>
                <span>{plural('profile.trips_count', u.trips)}</span>
              </div>
              <div className="admin-user-dates">
                <span>{t('admin.joined', { date: formatDate(u.createdAt) })}</span>
                <span>{t('admin.last_login', { date: formatDate(u.lastLoginAt) })}</span>
              </div>

              <div className="admin-user-actions">
                <button className="admin-icon-action" title={t('admin.show_logins')} aria-label={t('admin.show_logins')}
                        onClick={() => onShowLogins({ id: u.id, username: u.username })}>
                  <History size={17} />
                </button>
                {u.blockedAt ? (
                  <button className="admin-icon-action success" title={t('admin.unblock')} aria-label={t('admin.unblock')} disabled={busy}
                          onClick={() => run(() => adminApi.unblock(token, u.id), t('admin.alert_unblocked', { name: u.username }))}>
                    <UserCheck size={17} />
                  </button>
                ) : isMe || isAdmin ? (
                  <button className="admin-icon-action warning" title={isAdmin ? t('admin.cannot_block_admin') : t('admin.block')}
                          aria-label={t('admin.block')} disabled>
                    <Ban size={17} />
                  </button>
                ) : (
                  <ConfirmPopover
                    message={t('admin.block_confirm')} confirmLabel={t('profile.yes')} cancelLabel={t('profile.no')} align="end"
                    onConfirm={() => run(() => adminApi.block(token, u.id), t('admin.alert_blocked', { name: u.username }))}
                    renderTrigger={(toggle, open) => (
                      <button className="admin-icon-action warning" title={t('admin.block')} aria-label={t('admin.block')}
                              aria-expanded={open} onClick={toggle}>
                        <Ban size={17} />
                      </button>
                    )}
                  />
                )}
                <button className="admin-icon-action" disabled={isMe || busy}
                        title={isMe ? t('admin.cannot_change_own_role') : isAdmin ? t('admin.demote') : t('admin.promote')}
                        aria-label={isAdmin ? t('admin.demote') : t('admin.promote')}
                        onClick={() => run(() => adminApi.changeRole(token, u.id, isAdmin ? 'ROLE_USER' : 'ROLE_ADMIN'),
                          t('admin.alert_role_updated', { role: isAdmin ? t('admin.role_user') : t('admin.role_admin') }))}>
                  {isAdmin ? <ShieldMinus size={17} /> : <ShieldPlus size={17} />}
                </button>
                {isMe ? (
                  <button className="admin-icon-action danger" title={t('admin.delete')} aria-label={t('admin.delete')} disabled>
                    <Trash2 size={17} />
                  </button>
                ) : (
                  <ConfirmPopover
                    message={t('admin.delete_confirm')} confirmLabel={t('profile.yes')} cancelLabel={t('profile.no')} align="end"
                    onConfirm={() => run(() => adminApi.deleteUser(token, u.id), t('admin.alert_deleted'))}
                    renderTrigger={(toggle, open) => (
                      <button className="admin-icon-action danger" title={t('admin.delete')} aria-label={t('admin.delete')}
                              aria-expanded={open} onClick={toggle}>
                        <Trash2 size={17} />
                      </button>
                    )}
                  />
                )}
              </div>
            </li>
          );
        })}
        {data && data.items.length === 0 && <li className="admin-panel-empty">{t('admin.no_users')}</li>}
      </ul>

      {data && data.page + 1 < data.totalPages && (
        <div className="admin-more">
          <button className="btn btn-secondary" onClick={() => setPage(page + 1)}>{t('admin.load_more')}</button>
        </div>
      )}
    </section>
  );
};

export default AdminUsers;
