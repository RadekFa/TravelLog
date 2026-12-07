import React, { useEffect, useState } from 'react';
import '../styles/componentsStyles/MapLegend.scss';
import { useLanguage } from '../context/LanguageContext';
import { TOTAL_COUNTRIES } from '../services/countriesApi';

interface MapLegendProps {
  visitedCount: number;
  totalCount?: number;
  continentCount?: number;
  tripCount?: number;
  daysTravelled?: number;
}

const RADIUS = 52;
const CIRCUMFERENCE = 2 * Math.PI * RADIUS;

// hlavní karta statistik: podíl procestovaného světa a souhrnná čísla
const MapLegend: React.FC<MapLegendProps> = ({ visitedCount, totalCount = TOTAL_COUNTRIES, continentCount = 0, tripCount = 0, daysTravelled = 0 }) => {
  const { t, lang } = useLanguage();
  const percentage = totalCount > 0 ? (visitedCount / totalCount) * 100 : 0;
  const [animatedOffset, setAnimatedOffset] = useState(CIRCUMFERENCE);

  // kruh se po načtení plynule vyplní
  useEffect(() => {
    const timeout = setTimeout(() => setAnimatedOffset(CIRCUMFERENCE - (percentage / 100) * CIRCUMFERENCE), 150);
    return () => clearTimeout(timeout);
  }, [percentage]);

  const stats = [
    { value: continentCount, label: t('main_page.stat_continents') },
    { value: tripCount, label: t('main_page.stat_trips') },
    { value: daysTravelled, label: t('main_page.stat_days') },
  ];

  return (
    <section className="map-legend" aria-label={t('map_legend.world')}>
      <div className="legend-top">
        <div className="legend-main">
          <p className="legend-label">{t('map_legend.countries')}</p>
          <p className="legend-number">{visitedCount}<span>/{totalCount}</span></p>
        </div>

        <div className="legend-ring">
          <svg viewBox="0 0 128 128" className="progress-ring" aria-hidden="true">
            <circle className="progress-ring__background" strokeWidth="12" fill="transparent" r={RADIUS} cx="64" cy="64" />
            <circle className="progress-ring__circle" strokeWidth="12" fill="transparent" r={RADIUS} cx="64" cy="64"
                    strokeDasharray={CIRCUMFERENCE} strokeDashoffset={animatedOffset} />
          </svg>
          <div className="legend-ring-value">
            <strong>{Math.round(percentage)}%</strong>
            <span>{t('map_legend.world')}</span>
          </div>
        </div>
      </div>

      <div className="legend-stats">
        {stats.map((stat) => (
          <div key={stat.label} className="legend-stat">
            <strong>{stat.value.toLocaleString(lang)}</strong>
            <span>{stat.label}</span>
          </div>
        ))}
      </div>
    </section>
  );
};

export default MapLegend;
