import { useEffect, useState } from 'react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import { useAlertToast } from '../context/AlertToastContext';
import { useAchievementToast } from '../context/AchievementToastContext';
import { achievementIcons, fallbackAchievementIcon } from '../data/achievementIcons';
import { playApi, type ChallengeOverview } from '../services/playApi';

/*
výzvy týdne a měsíce; nově splněné výzvy a odemčené úspěchy oznámí
- server vrací nově splněné výzvy jen jednou, takže oznámení zobrazí ta stránka, která se načte první
  (připomínka na Domů nebo stránka Úspěchy)
*/
export const useChallenges = (): ChallengeOverview | null => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const { showAlert } = useAlertToast();
  const { showAchievement } = useAchievementToast();
  const [overview, setOverview] = useState<ChallengeOverview | null>(null);

  useEffect(() => {
    let ignore = false;
    playApi.challenges(token)
      .then((data) => {
        if (ignore) return;
        setOverview(data);
        data.newlyCompleted.forEach((code) => showAlert(t('challenges.completed_toast', { name: t(`challenges.name_${code}`) }), 'success'));
        data.newlyUnlocked.forEach((a) => showAchievement({
          code: a.code, title: t(`achievements.${a.code}.title`), svgIcon: achievementIcons[a.code] ?? fallbackAchievementIcon,
        }));
      })
      .catch((err) => console.error('Challenges load failed:', err));
    return () => { ignore = true; };
  }, [token, t, showAlert, showAchievement]);

  return overview;
};
