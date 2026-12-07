import React, { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { ChevronRight, Trophy } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { REWARDS_CHANGED, rewardsApi, type RewardsOverview } from '../services/rewardsApi';
import { useChallenges } from '../utils/useChallenges';
import '../styles/componentsStyles/GameReminder.scss';

/*
malá připomínka hry na Domů: kolik výzev týdne je splněno a jestli dnes čekají odměny
- když je co vyzvednout, je zvýrazněná a vede rovnou do Odměn, jinak do Úspěchů s výzvami
- bez dat (chyba serveru) se nezobrazí
*/
const GameReminder: React.FC = () => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const challenges = useChallenges();
  const [rewards, setRewards] = useState<RewardsOverview | null>(null);

  useEffect(() => {
    let ignore = false;
    const load = () => rewardsApi.overview(token)
      .then((data) => { if (!ignore) setRewards(data); })
      .catch(() => { /* připomínka je doplněk */ });
    load();
    window.addEventListener(REWARDS_CHANGED, load);
    return () => {
      ignore = true;
      window.removeEventListener(REWARDS_CHANGED, load);
    };
  }, [token]);

  if (!challenges && !rewards) return null;
  const claimable = rewards?.claimable ?? false;
  const parts = [
    challenges && t('game_reminder.challenges', {
      done: challenges.weekly.filter((c) => c.completed).length, total: challenges.weekly.length,
    }),
    rewards && t(claimable ? 'game_reminder.claimable' : 'game_reminder.claimed'),
  ].filter(Boolean);

  return (
    <Link to={claimable ? '/rewards' : '/achievements'} className={`card game-reminder fade-in-up${claimable ? ' claimable' : ''}`}>
      <span className="game-reminder-icon"><Trophy size={20} aria-hidden /></span>
      <span className="game-reminder-text">
        <strong>{t('game_reminder.title')}</strong>
        <span>{parts.join(' · ')}</span>
      </span>
      <ChevronRight size={20} className="game-reminder-arrow" aria-hidden />
    </Link>
  );
};

export default GameReminder;
