import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useNavigate, useSearchParams } from 'react-router-dom';

import AdminUserManagement from '../components/AdminUserManagement';
import AdminStats from '../components/AdminStats';
import AdminChart, { type YearStats } from '../components/AdminChart';
import AdminTopCountries from '../components/AdminTopCountries';
import AdminModeration from '../components/AdminModeration';
import AdminActivityLog from '../components/AdminActivityLog';
import { adminApi, type AdminOverview } from '../services/adminApi';

import '../styles/pagesStyles/AdminPage.scss';
import '../styles/componentsStyles/AdminPanels.scss';
import { API_URL } from '../config/api';

const TABS = ['overview', 'users', 'moderation', 'activity'] as const;
type Tab = typeof TABS[number];

const AdminPage = () => {
    const [overview, setOverview] = useState<AdminOverview | null>(null);
    const [chartData, setChartData] = useState<YearStats[]>([]);
    const { token, logout, user: currentUser } = useAuth();
    const { t } = useLanguage();
    const navigate = useNavigate();
    // aktivní záložka je v URL, aby přežila obnovení stránky
    const [searchParams, setSearchParams] = useSearchParams();
    const requested = searchParams.get('tab');
    const tab: Tab = TABS.includes(requested as Tab) ? (requested as Tab) : 'overview';

    useEffect(() => {
        if (!token || tab !== 'overview') return;
        let ignore = false; // výsledek starého požadavku se zahodí, pokud se mezitím změní token

        adminApi.overview(token)
            .then(data => { if (!ignore) setOverview(data); })
            .catch(error => console.error("Error fetching admin overview:", error));

        fetch(`${API_URL}/api/users/stats/summary`, {
            headers: { 'Authorization': `Bearer ${token}` }
        })
            .then(res => res.ok ? res.json() : null)
            .then(resData => {
                if (ignore || !resData) return;
                setChartData(resData.history);
            })
            .catch(error => console.error("Error fetching admin stats:", error));

        return () => { ignore = true; };
    }, [token, tab]);

    const handleSignOut = () => {
        logout();
        navigate("/");
    };

    return (
        <div className="admin-page">
            <header className="admin-page-header">
                <div className="header-left">
                    <h1>{t('admin.title')}</h1>
                    <p>{t('admin.subtitle')}</p>
                </div>
                <div className="header-right">
                    <button className="admin-logout-btn" onClick={handleSignOut}>
                        <svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                            <path d="M9 21H5a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h4"></path>
                            <polyline points="16 17 21 12 16 7"></polyline>
                            <line x1="21" y1="12" x2="9" y2="12"></line>
                        </svg>
                        <span>{t('admin.logout')}</span>
                    </button>
                </div>
            </header>

            <main className="admin-main-content">
                <div className="admin-container-stack">
                    <nav className="admin-tabs" role="tablist">
                        {TABS.map((name) => (
                            <button
                                key={name}
                                role="tab"
                                aria-selected={tab === name}
                                className={tab === name ? 'active' : ''}
                                onClick={() => setSearchParams({ tab: name })}
                            >
                                {t(`admin.tab_${name}`)}
                            </button>
                        ))}
                    </nav>

                    {tab === 'overview' && (
                        <>
                            {/* Statistiky všech modulů */}
                            <section className="stats-section">
                                <AdminStats overview={overview} />
                            </section>

                            {/* Grafy vývoje a nejnavštěvovanější státy */}
                            <section className="admin-overview-grid">
                                <AdminChart data={chartData} />
                                <AdminTopCountries countries={overview?.topCountries ?? []} />
                            </section>
                        </>
                    )}

                    {tab === 'users' && (
                        <section className="management-section">
                            <AdminUserManagement token={token} currentUser={currentUser} />
                        </section>
                    )}

                    {tab === 'moderation' && <AdminModeration />}

                    {tab === 'activity' && <AdminActivityLog />}
                </div>
            </main>
        </div>
    );
};

export default AdminPage;
