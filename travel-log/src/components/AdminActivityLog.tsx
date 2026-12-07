import React, { useEffect, useState } from "react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { adminApi, type AdminActionEntry } from "../services/adminApi";
import "../styles/componentsStyles/AdminPanels.scss";

// záznam akcí administrátorů (posledních 50)
const AdminActivityLog: React.FC = () => {
  const { token } = useAuth();
  const { t, lang } = useLanguage();
  const { showAlert } = useAlertToast();
  const [actions, setActions] = useState<AdminActionEntry[] | null>(null);

  useEffect(() => {
    let ignore = false;
    adminApi.actions(token, 0)
      .then((result) => { if (!ignore) setActions(result.items); })
      .catch(() => { if (!ignore) showAlert(t('common.load_failed'), 'error'); });
    return () => { ignore = true; };
  }, [token, showAlert, t]);

  return (
    <div className="admin-panel">
      <h3>{t('admin.activity_title')}</h3>
      {actions !== null && actions.length === 0 ? (
        <p className="admin-panel-empty">{t('admin.activity_empty')}</p>
      ) : (
        <div className="admin-table-wrapper">
          <table className="admin-activity-table">
            <thead>
              <tr>
                <th>{t('admin.col_time')}</th>
                <th>{t('admin.col_admin')}</th>
                <th>{t('admin.col_action')}</th>
                <th>{t('admin.col_target')}</th>
              </tr>
            </thead>
            <tbody>
              {(actions ?? []).map((action) => (
                <tr key={action.id}>
                  <td>{new Date(action.createdAt).toLocaleString(lang)}</td>
                  <td>{action.adminUsername}</td>
                  <td><span className={`action-badge ${action.action.toLowerCase()}`}>{t(`admin.action_${action.action}`)}</span></td>
                  <td>{action.details}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
};

export default AdminActivityLog;
