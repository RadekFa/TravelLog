import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

import BottomMenu from '../components/BottomMenu';
import PageHeader from '../components/PageHeader';
import AdminStats from '../components/AdminStats';
import AdminActivityChart from '../components/AdminActivityChart';
import AdminTopCountries from '../components/AdminTopCountries';
import AdminUsers from '../components/AdminUsers';
import AdminLogins from '../components/AdminLogins';
import AdminModeration from '../components/AdminModeration';
import AdminActivityLog from '../components/AdminActivityLog';
import { adminApi, type AdminOverview, type DailyActivity } from '../services/adminApi';

import '../styles/pagesStyles/AdminPage.scss';
import '../styles/componentsStyles/AdminPanels.scss';

const TABS = ['overview', 'users', 'logins', 'moderation', 'activity'] as const;
type Tab = typeof TABS[number];

// administrace: přehled provozu, správa uživatelů, historie přihlášení, moderace a záznam akcí
const AdminPage = () => {
    const [overview, setOverview] = useState<AdminOverview | null>(null);
    const [activity, setActivity] = useState<DailyActivity[]>([]);
    const [loginUser, setLoginUser] = useState<{ id: number; username: string } | null>(null);
    const { token } = useAuth();
    const { t } = useLanguage();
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
        adminApi.activity(token, 30)
            .then(data => { if (!ignore) setActivity(data); })
            .catch(error => console.error("Error fetching admin activity:", error));

        return () => { ignore = true; };
    }, [token, tab]);

    const showLogins = (user: { id: number; username: string }) => {
        setLoginUser(user);
        setSearchParams({ tab: 'logins' });
    };

    return (
        <div className="admin-page">
            <div className="page">
                <PageHeader eyebrow={t('admin.eyebrow')} title={t('admin.title')} subtitle={t('admin.subtitle')} />

                <nav className="segmented admin-tabs" role="tablist">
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

                <div className="admin-content fade-in-up" key={tab}>
                    {tab === 'overview' && (
                        <>
                            <AdminStats overview={overview} />
                            <div className="admin-overview-grid">
                                <AdminActivityChart data={activity} />
                                <AdminTopCountries countries={overview?.topCountries ?? []} />
                            </div>
                        </>
                    )}
                    {tab === 'users' && <AdminUsers onShowLogins={showLogins} />}
                    {tab === 'logins' && <AdminLogins user={loginUser} onClearUser={() => setLoginUser(null)} />}
                    {tab === 'moderation' && <AdminModeration />}
                    {tab === 'activity' && <AdminActivityLog />}
                </div>
            </div>

            <BottomMenu />
        </div>
    );
};

export default AdminPage;
