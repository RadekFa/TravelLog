import React from 'react';
import { Building2, Camera, Earth, Flag, Heart, NotebookPen, Plane, Target, Trophy, type LucideIcon } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { XP_CAPS, XP_RULES, type Level, type LevelBreakdown } from '../services/gamificationApi';
import '../styles/componentsStyles/XpBreakdown.scss';

const ROWS: { key: keyof LevelBreakdown; icon: LucideIcon; tint: string }[] = [
  { key: 'countries', icon: Flag, tint: 'azure' },
  { key: 'continents', icon: Earth, tint: 'soft' },
  { key: 'trips', icon: Plane, tint: 'navy' },
  { key: 'achievements', icon: Trophy, tint: 'azure' },
  { key: 'photos', icon: Camera, tint: 'ocean' },
  { key: 'entries', icon: NotebookPen, tint: 'navy' },
  { key: 'cities', icon: Building2, tint: 'soft' },
  { key: 'dreams', icon: Heart, tint: 'azure' },
  { key: 'challenges', icon: Target, tint: 'navy' },
];

// z čeho se skládají zkušenostní body – uživatel vidí, čím může postoupit na další úroveň
const XpBreakdown: React.FC<{ level: Level }> = ({ level }) => {
  const { t, lang } = useLanguage();

  return (
    <section className="card xp-breakdown">
      <div className="xp-breakdown-header">
        <h2>{t('gamification.breakdown_title')}</h2>
        <span className="chip chip-accent">{t('gamification.xp_total', { xp: level.xp.toLocaleString(lang) })}</span>
      </div>
      <ul>
        {ROWS.map(({ key, icon: Icon, tint }) => {
          const count = level.breakdown[key];
          const counted = Math.min(count, XP_CAPS[key] ?? Infinity);
          return (
            <li key={key}>
              <span className={`fact-icon tone-${tint}`}><Icon size={16} /></span>
              <span className="xp-label">
                {t(`gamification.source_${key}`)}
                <small>{t('gamification.per_item', { xp: XP_RULES[key] })}</small>
              </span>
              <span className="xp-count">{count.toLocaleString(lang)}×</span>
              <strong>+{(counted * XP_RULES[key]).toLocaleString(lang)}</strong>
            </li>
          );
        })}
      </ul>
    </section>
  );
};

export default XpBreakdown;
