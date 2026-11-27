import React from 'react';
import { Activity, Ban, Camera, HeartHandshake, KeyRound, Plane, Route, Users, type LucideIcon } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { AdminOverview } from '../services/adminApi';
import { formatBytes } from '../utils/format';
import '../styles/componentsStyles/AdminStats.scss';

interface StatCard {
  icon: LucideIcon;
  tint: string;
  label: string;
  value: number;
  sub: string;
  alert?: boolean;
}

// souhrnné statistiky provozu napříč moduly aplikace
const AdminStats: React.FC<{ overview: AdminOverview | null }> = ({ overview }) => {
  const { t, lang } = useLanguage();
  if (!overview) {
    return <div className="admin-stats-row">{Array.from({ length: 8 }, (_, i) => <div key={i} className="skeleton admin-stat-skeleton" />)}</div>;
  }

  const cards: StatCard[] = [
    { icon: Users, tint: 'blue', label: t('admin.stat_users'), value: overview.users, sub: t('admin.stat_users_new', { count: overview.newUsersLast30Days }) },
    { icon: Activity, tint: 'green', label: t('admin.stat_logins'), value: overview.activeLoginsLast7Days, sub: t('admin.stat_logins_sub') },
    { icon: Plane, tint: 'indigo', label: t('admin.stat_trips'), value: overview.trips, sub: t('admin.stat_active_trips', { count: overview.activeUsersLast30Days }) },
    { icon: Camera, tint: 'purple', label: t('admin.stat_photos'), value: overview.photos, sub: t('admin.stat_photos_sub', { size: formatBytes(overview.photoStorageBytes, lang) }) },
    { icon: Route, tint: 'teal', label: t('admin.stat_routes'), value: overview.routes, sub: t('admin.stat_routes_sub', { count: overview.completedRoutes }) },
    { icon: HeartHandshake, tint: 'red', label: t('admin.stat_friendships'), value: overview.friendships, sub: t('admin.stat_friendships_sub') },
    { icon: KeyRound, tint: 'orange', label: t('admin.stat_failed_logins'), value: overview.failedLoginsLast7Days, sub: t('admin.stat_failed_logins_sub'),
      alert: overview.failedLoginsLast7Days > 0 },
    { icon: Ban, tint: 'yellow', label: t('admin.stat_blocked'), value: overview.blockedUsers, sub: t('admin.stat_blocked_sub') },
  ];

  return (
    <div className="admin-stats-row">
      {cards.map(({ icon: Icon, tint, label, value, sub, alert }) => (
        <div key={label} className={`stat-card card${alert ? ' alert' : ''}`}>
          <span className={`stat-icon tint-${tint}`}><Icon size={18} /></span>
          <p className="stat-value">{value.toLocaleString(lang)}</p>
          <p className="stat-label">{label}</p>
          <p className="stat-subtext">{sub}</p>
        </div>
      ))}
    </div>
  );
};

export default AdminStats;
