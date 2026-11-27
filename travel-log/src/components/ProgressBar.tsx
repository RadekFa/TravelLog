import React, { useEffect, useState } from 'react';
import { Target } from 'lucide-react';
import '../styles/componentsStyles/ProgressBar.scss';
import { useLanguage } from '../context/LanguageContext';

interface ProgressBarProps {
  visitedCount: number;
  travelGoal: number;
}

// karta cestovatelského cíle (počet zemí, který si uživatel nastavil)
const ProgressBar: React.FC<ProgressBarProps> = ({ visitedCount, travelGoal }) => {
  const { t } = useLanguage();
  const remainingCount = travelGoal - visitedCount;
  const targetProgress = travelGoal > 0 ? Math.min((visitedCount / travelGoal) * 100, 100) : 0;
  const [animatedProgress, setAnimatedProgress] = useState(0);

  useEffect(() => {
    const timeout = setTimeout(() => setAnimatedProgress(targetProgress), 150);
    return () => clearTimeout(timeout);
  }, [targetProgress]);

  return (
    <section className="goal-progress card">
      <div className="progress-header-row">
        <span className="goal-icon"><Target size={20} /></span>
        <div className="header-left-side">
          <h2 className="h2-progressBar">{t('progress_bar.goal_title')}</h2>
          <span className="progress-count">{visitedCount}/{travelGoal} {t('progress_bar.countries')}</span>
        </div>
        <strong className="goal-percent">{Math.round(targetProgress)}%</strong>
      </div>

      <div className="progress-bar">
        <div className="progress-fill" style={{ width: `${animatedProgress}%` }} />
      </div>

      <p className="progress-remaining">
        {remainingCount > 0 ? `${remainingCount} ${t('progress_bar.to_go')}` : t('progress_bar.reached')}
      </p>
    </section>
  );
};

export default ProgressBar;
