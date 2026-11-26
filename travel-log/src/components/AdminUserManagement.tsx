import React, { useEffect, useState } from 'react';
import { Mail, Calendar, Globe, Trash2, Search, UserMinus, UserPlus } from 'lucide-react';
import { API_URL } from '../config/api';
// 1. IMPORT NOVÉHO KONTEXTU
import { useAlertToast } from '../context/AlertToastContext';
import type { UserData } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import '../styles/componentsStyles/AdminUserManagement.scss';

// uživatel, jak ho vrací administrátorský endpoint /api/users
interface AdminUser {
    id: number;
    email: string;
    fullName: string;
    username: string;
    role: string;
    registrationYear: number;
    visitedCountriesCount: number;
}

interface AdminUserManagementProps {
    token: string | null;
    currentUser: UserData | null;
}

const AdminUserManagement: React.FC<AdminUserManagementProps> = ({ token, currentUser }) => {
    const [users, setUsers] = useState<AdminUser[]>([]);
    const [searchQuery, setSearchQuery] = useState('');
    const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
    const [reloadKey, setReloadKey] = useState(0); // zvýšení vynutí nové načtení seznamu

    // 2. VYTÁHNUTÍ FUNKCE PRO ZOBRAZENÍ ALERTU
    const { showAlert } = useAlertToast();
    const { t } = useLanguage();
    const roleName = (role: string) => role === 'ROLE_ADMIN' ? t('admin.role_admin') : t('admin.role_user');

    useEffect(() => {
        if (!token) return;
        let ignore = false; // odpověď na starší hledání nepřepíše novější výsledek

        const url = `${API_URL}/api/users${searchQuery ? `?search=${encodeURIComponent(searchQuery)}` : ''}`;
        fetch(url, { headers: { 'Authorization': `Bearer ${token}` } })
            .then(res => res.ok ? res.json() : null)
            .then((data: AdminUser[] | null) => {
                if (!ignore && data) setUsers(data);
            })
            .catch(error => console.error("Failed to fetch users:", error));

        return () => { ignore = true; };
    }, [token, searchQuery, reloadKey]);

    const reloadUsers = () => setReloadKey(key => key + 1);

    const getInitials = (name: string) => {
        if (!name) return "?";
        return name.split(' ').map(n => n[0]).join('').toUpperCase();
    };

    const handleDeleteConfirm = async (id: number) => {
        try {
            const response = await fetch(`${API_URL}/api/users/${id}`, {
                method: 'DELETE',
                headers: { 'Authorization': `Bearer ${token}` }
            });
            if (response.ok) {
                setDeleteConfirmId(null);
                reloadUsers();
                // 3. ÚSPĚŠNÝ ALERT PO SMAZÁNÍ
                showAlert(t('admin.alert_deleted'), 'success');
            } else {
                showAlert(t('admin.alert_delete_failed'), 'error');
            }
        } catch {
            showAlert(t('admin.alert_server'), 'error');
        }
    };

    const toggleRole = async (id: number, currentRole: string) => {
        try {
            const newRole = currentRole === 'ROLE_ADMIN' ? 'ROLE_USER' : 'ROLE_ADMIN';
            const response = await fetch(`${API_URL}/api/users/${id}/role`, {
                method: 'PUT',
                headers: {
                    'Authorization': `Bearer ${token}`,
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ role: newRole })
            });

            if (response.ok) {
                reloadUsers();
                // 4. ÚSPĚŠNÝ ALERT PO ZMĚNĚ ROLE
                showAlert(t('admin.alert_role_updated', { role: roleName(newRole) }), 'success');
            } else {
                showAlert(t('admin.alert_role_failed'), 'error');
            }
        } catch {
            showAlert(t('admin.alert_server'), 'error');
        }
    };

    const isCurrentUser = (userId: number) => {
        if (!currentUser) return false;
        return userId === currentUser.id;
    };

    if (!token || !currentUser) {
        return <div style={{ padding: '40px', textAlign: 'center', color: '#888' }}>{t('admin.loading')}</div>;
    }

    return (
        <div className="admin-user-management">
            <div className="management-card">
                <div className="card-header">
                    <div className="header-info">
                        <h2>{t('admin.all_users')}</h2>
                        <p>{t('admin.showing_count', { count: users.length })}</p>
                    </div>
                    <div className="search-box">
                        <Search className="search-icon" size={18} />
                        <input
                            type="text"
                            placeholder={t('admin.search_placeholder')}
                            value={searchQuery}
                            onChange={(e) => setSearchQuery(e.target.value)}
                        />
                    </div>
                </div>

                <div className="table-wrapper">
                    <table className="users-table">
                        <thead>
                            <tr>
                                <th>{t('admin.col_user')}</th>
                                <th className="centerTh">{t('admin.col_joined')}</th>
                                <th className="centerTh">{t('admin.col_countries')}</th>
                                <th className="centerTh">{t('admin.col_role')}</th>
                                <th className="centerTh">{t('admin.col_actions')}</th>
                            </tr>
                        </thead>
                        <tbody>
                            {users.length > 0 ? (
                                users.map(u => {
                                    const isMe = isCurrentUser(u.id);
                                    return (
                                        <tr key={u.id} className={isMe ? 'row-me' : ''}>
                                            <td>
                                                <div className="user-profile">
                                                    <div className="avatar">{getInitials(u.fullName)}</div>
                                                    <div className="details">
                                                        <span className="name">{u.fullName}</span>
                                                        <span className="email"><Mail size={12} /> {u.email}</span>
                                                    </div>
                                                </div>
                                            </td>
                                            <td className="centerTh">
                                                <div className="icon-text" style={{ justifyContent: 'center' }}>
                                                    <Calendar size={14} />
                                                    <span>{u.registrationYear}</span>
                                                </div>
                                            </td>
                                            <td className="centerTh">
                                                <div className="icon-text" style={{ justifyContent: 'center' }}>
                                                    <Globe size={14} className="icon-blue" />
                                                    <span className="count">{u.visitedCountriesCount}</span>
                                                </div>
                                            </td>
                                            <td className="centerTh">
                                                <span className={`role-badge ${u.role === 'ROLE_ADMIN' ? 'admin' : 'user'}`}>
                                                    {roleName(u.role)}
                                                </span>
                                            </td>
                                            <td>
                                                <div className="action-buttons">
                                                    <button
                                                        className="btn-promote"
                                                        onClick={() => toggleRole(u.id, u.role)}
                                                        disabled={isMe}
                                                        title={isMe ? t('admin.cannot_change_own_role') : ""}
                                                    >
                                                        {u.role === 'ROLE_ADMIN' ? <UserMinus size={16} /> : <UserPlus size={16} />}
                                                        <span>{u.role === 'ROLE_ADMIN' ? t('admin.demote') : t('admin.promote')}</span>
                                                    </button>

                                                    <div className="delete-popover-container">
                                                        <button
                                                            className={`btn-delete ${deleteConfirmId === u.id ? "active" : ""}`}
                                                            onClick={() => setDeleteConfirmId(deleteConfirmId === u.id ? null : u.id)}
                                                            disabled={isMe}
                                                        >
                                                            <Trash2 size={16} />
                                                            <span>{t('admin.delete')}</span>
                                                        </button>

                                                        {deleteConfirmId === u.id && (
                                                            <div className="inline-delete-popover">
                                                                <p>{t('admin.delete_confirm')}</p>
                                                                <div className="popover-btns">
                                                                    <button className="btn-yes" onClick={() => handleDeleteConfirm(u.id)}>{t('admin.yes')}</button>
                                                                    <button className="btn-no" onClick={() => setDeleteConfirmId(null)}>{t('admin.no')}</button>
                                                                </div>
                                                                <div className="popover-arrow"></div>
                                                            </div>
                                                        )}
                                                    </div>
                                                </div>
                                            </td>
                                        </tr>
                                    );
                                })
                            ) : (
                                <tr>
                                    <td colSpan={5} style={{ textAlign: 'center', padding: '40px', color: '#888' }}>
                                        {t('admin.no_users')}
                                    </td>
                                </tr>
                            )}
                        </tbody>
                    </table>
                </div>
            </div>
        </div>
    );
};

export default AdminUserManagement;