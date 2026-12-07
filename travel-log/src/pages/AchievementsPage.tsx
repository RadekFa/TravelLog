import React, { useEffect, useState } from 'react';
import PageHeader from '../components/PageHeader';
import SectionTabs from '../components/SectionTabs';
import ChallengesCard from '../components/ChallengesCard';
import XpBreakdown from '../components/XpBreakdown';
import Achievements from '../components/Achievements';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useTrips } from '../context/TripContext';
import { gamificationApi, type Level } from '../services/gamificationApi';
import '../styles/pagesStyles/AchievementsPage.scss';

// Hra → Úspěchy: výzvy týdne a měsíce, z čeho se skládají body zkušeností a všechny úspěchy
const AchievementsPage: React.FC = () => {
  const { t } = useLanguage();
  const { token } = useAuth();
  const { trips } = useTrips();
  const [level, setLevel] = useState<Level | null>(null);

  // úroveň se přepočítá po každé změně cest (body za státy, cesty a úspěchy)
  useEffect(() => {
    let ignore = false;
    gamificationApi.level(token)
      .then((data) => { if (!ignore) setLevel(data); })
      .catch((error) => console.error('Level load failed:', error));
    return () => { ignore = true; };
  }, [token, trips]);

  return (
    <div className="achievements-page">
      <div className="page">
        <SectionTabs section="game" />
        <PageHeader title={t('achievements_page.title')} subtitle={t('achievements_page.subtitle')} />
        <ChallengesCard />
        {level && <XpBreakdown level={level} />}
        <Achievements />
      </div>
    </div>
  );
};

export default AchievementsPage;
