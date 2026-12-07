import { useCallback, useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';

import PageHeader from '../components/PageHeader';
import AdminStats from '../components/AdminStats';
import AdminActivityChart from '../components/AdminActivityChart';
import AdminTopCountries from '../components/AdminTopCountries';
import AdminUsers from '../components/AdminUsers';
import AdminLogins from '../components/AdminLogins';
import AdminModeration from '../components/AdminModeration';
import AdminActivityLog from '../components/AdminActivityLog';
import AdminReports from '../components/AdminReports';
import { reportsApi } from '../services/reportsApi';
import { adminApi, type AdminOverview, type DailyActivity } from '../services/adminApi';
import { ErrorState } from '../components/StateMessage';

import '../styles/pagesStyles/AdminPage.scss';
import '../styles/componentsStyles/AdminPanels.scss';

const TABS = ['overview', 'reports', 'users', 'logins', 'moderation', 'activity'] as const;
type Tab = typeof TABS[number];

// administrace: přehled provozu, nahlášený obsah, správa uživatelů, historie přihlášení, moderace a záznam akcí
const AdminPage = () => {
    const [overview, setOverview] = useState<AdminOverview | null>(null);
    const [activity, setActivity] = useState<DailyActivity[]>([]);
    const [loginUser, setLoginUser] = useState<{ id: number; username: string } | null>(null);
    // počet nahlášeného obsahu čekajícího na vyřízení (odznak u záložky)
    const [openReports, setOpenReports] = useState(0);
    // přehled se nenačetl – místo věčné kostry chyba s „Zkusit znovu“
    const [overviewFailed, setOverviewFailed] = useState(false);
    const [attempt, setAttempt] = useState(0);
    const { token } = useAuth();
    const { t } = useLanguage();
    // aktivní záložka je v URL, aby přežila obnovení stránky
    const [searchParams, setSearchParams] = useSearchParams();
    const requested = searchParams.get('tab');
    const tab: Tab = TABS.includes(requested as Tab) ? (requested as Tab) : 'overview';

    useEffect(() => {
        if (!token || tab !== 'overview') return;
        let ignore = false; // výsledek starého požadavku se zahodí, pokud se mezitím změní token

        Promise.all([adminApi.overview(token), adminApi.activity(token, 30)])
            .then(([data, days]) => {
                if (ignore) return;
                setOverview(data);
                setActivity(days);
            })
            .catch(() => { if (!ignore) setOverviewFailed(true); });

        return () => { ignore = true; };
    }, [token, tab, attempt]);

    useEffect(() => {
        if (!token) return;
        let ignore = false;
        reportsApi.count(token)
            .then(data => { if (!ignore) setOpenReports(data.open); })
            .catch(() => { /* odznak je jen doplněk */ });
        return () => { ignore = true; };
    }, [token]);
    const updateReportCount = useCallback((open: number) => setOpenReports(open), []);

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
                            {name === 'reports' && openReports > 0 && <span className="admin-tab-badge">{openReports}</span>}
                        </button>
                    ))}
                </nav>

                <div className="admin-content fade-in-up" key={tab}>
                    {tab === 'overview' && overviewFailed && (
                        <ErrorState onRetry={() => { setOverviewFailed(false); setAttempt((n) => n + 1); }} />
                    )}
                    {tab === 'overview' && !overviewFailed && (
                        <>
                            <AdminStats overview={overview} />
                            <div className="admin-overview-grid">
                                <AdminActivityChart data={activity} />
                                <AdminTopCountries countries={overview?.topCountries ?? []} />
                            </div>
                        </>
                    )}
                    {tab === 'reports' && <AdminReports onCountChange={updateReportCount} />}
                    {tab === 'users' && <AdminUsers onShowLogins={showLogins} />}
                    {tab === 'logins' && <AdminLogins user={loginUser} onClearUser={() => setLoginUser(null)} />}
                    {tab === 'moderation' && <AdminModeration />}
                    {tab === 'activity' && <AdminActivityLog />}
                </div>
            </div>

        </div>
    );
};

export default AdminPage;
