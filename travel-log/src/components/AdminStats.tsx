import React from 'react';
import { Activity, Camera, HeartHandshake, Plane, Route, Users } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { AdminOverview } from '../services/adminApi';
import { formatBytes } from '../utils/format';
import '../styles/componentsStyles/AdminStats.scss';

// souhrnné statistiky provozu napříč moduly aplikace
const AdminStats: React.FC<{ overview: AdminOverview | null }> = ({ overview }) => {
  const { t, lang } = useLanguage();
  if (!overview) return null;

  const cards = [
    { icon: <Users size={30} />, label: t('admin.stat_users'), value: overview.users,
      sub: t('admin.stat_users_new', { count: overview.newUsersLast30Days }) },
    { icon: <Activity size={30} />, label: t('admin.stat_active'), value: overview.activeUsersLast30Days,
      sub: t('admin.stat_active_sub') },
    { icon: <Plane size={30} />, label: t('admin.stat_trips'), value: overview.trips,
      sub: t('admin.stat_trips_sub') },
    { icon: <Camera size={30} />, label: t('admin.stat_photos'), value: overview.photos,
      sub: t('admin.stat_photos_sub', { size: formatBytes(overview.photoStorageBytes, lang) }) },
    { icon: <Route size={30} />, label: t('admin.stat_routes'), value: overview.routes,
      sub: t('admin.stat_routes_sub', { count: overview.completedRoutes }) },
    { icon: <HeartHandshake size={30} />, label: t('admin.stat_friendships'), value: overview.friendships,
      sub: t('admin.stat_friendships_sub') },
  ];

  return (
    <div className="admin-stats-row">
      {cards.map((card) => (
        <div key={card.label} className="stat-card">
          <div className="stat-info">
            <p className="stat-label">{card.label}</p>
            <p className="stat-value">{card.value.toLocaleString(lang)}</p>
            <p className="stat-subtext">{card.sub}</p>
          </div>
          <div className="stat-icon-wrapper">{card.icon}</div>
        </div>
      ))}
    </div>
  );
};

export default AdminStats;
