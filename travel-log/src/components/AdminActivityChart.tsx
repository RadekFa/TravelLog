import React from 'react';
import { Area, AreaChart, CartesianGrid, Legend, ResponsiveContainer, Tooltip, XAxis, YAxis } from 'recharts';
import { useLanguage } from '../context/LanguageContext';
import type { DailyActivity } from '../services/adminApi';

const SERIES = [
  { key: 'activeUsers', color: '#2bc3ff' },
  { key: 'newTrips', color: '#30d158' },
  { key: 'registrations', color: '#bf5af2' },
] as const;

// denní aktivita za posledních 30 dní: přihlášení uživatelé, nové cesty a registrace
const AdminActivityChart: React.FC<{ data: DailyActivity[] }> = ({ data }) => {
  const { t, lang } = useLanguage();
  const dayFormat = new Intl.DateTimeFormat(lang, { day: 'numeric', month: 'numeric' });
  const rows = data.map((d) => ({ ...d, label: dayFormat.format(new Date(`${d.date}T12:00:00`)) }));

  return (
    <section className="card admin-panel admin-activity-chart">
      <div className="admin-panel-heading">
        <h2>{t('admin.activity_chart_title')}</h2>
        <span>{t('admin.activity_chart_hint')}</span>
      </div>
      <div className="admin-chart-area">
        <ResponsiveContainer width="100%" height={280}>
          <AreaChart data={rows} margin={{ top: 10, right: 8, left: -18, bottom: 0 }}>
            <defs>
              {SERIES.map((s) => (
                <linearGradient key={s.key} id={`fill-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={s.color} stopOpacity={0.35} />
                  <stop offset="100%" stopColor={s.color} stopOpacity={0} />
                </linearGradient>
              ))}
            </defs>
            <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="var(--color-separator)" />
            <XAxis dataKey="label" tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }} tickLine={false} axisLine={false} minTickGap={16} />
            <YAxis allowDecimals={false} tick={{ fill: 'var(--color-text-secondary)', fontSize: 12 }} tickLine={false} axisLine={false} />
            <Tooltip contentStyle={{ borderRadius: 14, border: 'none', boxShadow: 'var(--box-shadow)', background: 'var(--color-card-bg)', color: 'var(--color-text-dark)' }} />
            <Legend iconType="circle" wrapperStyle={{ fontSize: 13 }} />
            {SERIES.map((s) => (
              <Area key={s.key} type="monotone" dataKey={s.key} name={t(`admin.series_${s.key}`)} stroke={s.color} strokeWidth={2.5}
                    fill={`url(#fill-${s.key})`} />
            ))}
          </AreaChart>
        </ResponsiveContainer>
      </div>
    </section>
  );
};

export default AdminActivityChart;
