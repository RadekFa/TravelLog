import React from 'react';
import '../styles/componentsStyles/ContinentsStats.scss';
import { useLanguage } from '../context/LanguageContext';

interface Country {
  isoCode: string;
  continent: string;
}

interface ContinentStatsProps {
  visitedCountries: Country[];
  allCountries: Country[];
}

// pevné pořadí kontinentů, aby dlaždice při přidání cesty neposkakovaly
const CONTINENT_ORDER = ['EU', 'AS', 'AF', 'NA', 'SA', 'OC'];

// emoji symbol kontinentu (bez dalších obrázků)
const CONTINENT_SYMBOL: Record<string, string> = { EU: '🏰', AS: '🏯', AF: '🦒', NA: '🗽', SA: '🦜', OC: '🏝️' };

const ContinentStats: React.FC<ContinentStatsProps> = ({ visitedCountries, allCountries }) => {
  const { t } = useLanguage();
  const visitedCodes = new Set(visitedCountries.map(c => c.isoCode));

  const stats = CONTINENT_ORDER.map((continent) => {
    const countries = allCountries.filter((c) => c.continent === continent);
    const visited = countries.filter((c) => visitedCodes.has(c.isoCode)).length;
    const total = countries.length;
    return { continent, visited, total, percentage: total > 0 ? (visited / total) * 100 : 0 };
  });

  return (
    <div className="continent-stats">
      {stats.map(({ continent, visited, total, percentage }) => (
        <div key={continent} className={`continent-row card${visited > 0 ? ' visited' : ''}`}>
          <div className="continent-label">
            <span className="continent-symbol" aria-hidden="true">{CONTINENT_SYMBOL[continent]}</span>
            <span className="continent-name">{t(`continents.${continent}`)}</span>
          </div>
          <div className="continent-numbers">
            <strong>{Math.round(percentage)}%</strong>
            <span className="continent-count">{visited}/{total}</span>
          </div>
          <div className="progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={total} aria-valuenow={visited}
               aria-label={t(`continents.${continent}`)}>
            <div className="progress-fill" style={{ width: `${percentage}%` }} />
          </div>
        </div>
      ))}
    </div>
  );
};

export default ContinentStats;
