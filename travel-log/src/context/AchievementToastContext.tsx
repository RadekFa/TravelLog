import React, { createContext, useContext, useState, useCallback, useRef, type ReactNode } from 'react';
import { useLanguage } from './LanguageContext';
import '../styles/componentsStyles/AchievementToast.scss';

interface Achievement {
  code: string;
  title: string;
}

// zobrazený toast nese vlastní id, aby měl stabilní klíč i při opakovaném zobrazení stejného achievementu
interface Toast extends Achievement {
  toastId: number;
  svgIcon: string;
}

// ikony úspěchů (přes 20 kB) se stáhnou až s prvním oznámením, v hlavním balíčku by jen zdržovaly
const loadIcon = (code: string) => import('../data/achievementIcons')
  .then(({ achievementIcons, fallbackAchievementIcon }) => achievementIcons[code] ?? fallbackAchievementIcon)
  .catch(() => '');

interface AchievementToastContextType {
  showAchievement: (achievement: Achievement) => void;
}

const AchievementToastContext = createContext<AchievementToastContextType | undefined>(undefined);

export const AchievementToastProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  // Nyní používáme POLE (frontu), abychom mohli ukázat více odznaků pod sebou!
  const [toasts, setToasts] = useState<Toast[]>([]);
  const nextToastId = useRef(0);

  const showAchievement = useCallback((achievement: Achievement) => {
    void loadIcon(achievement.code).then((svgIcon) => {
      const toastId = nextToastId.current++;
      setToasts((prev) => [...prev, { ...achievement, svgIcon, toastId }]);

      // Každý toast automaticky zmizí po 5 vteřinách (odebere první prvek fronty)
      setTimeout(() => {
        setToasts((prev) => prev.slice(1));
      }, 5000);
    });
  }, []);

  const removeToast = (indexToRemove: number) => {
    setToasts((prev) => prev.filter((_, index) => index !== indexToRemove));
  };

  return (
    <AchievementToastContext.Provider value={{ showAchievement }}>
      {children}

      {/* Kontejner pro všechny aktivní toasty */}
      <div className="achievement-toast-container">
        {toasts.map((toast, index) => (
          <AchievementToast
            key={toast.toastId}
            achievement={toast}
            onClose={() => removeToast(index)}
          />
        ))}
      </div>
    </AchievementToastContext.Provider>
  );
};

export const useAchievementToast = () => {
  const context = useContext(AchievementToastContext);
  if (context === undefined) {
    throw new Error('useAchievementToast must be used within an AchievementToastProvider');
  }
  return context;
};

const AchievementToast: React.FC<{ achievement: Toast, onClose: () => void }> = ({ achievement, onClose }) => {
  const { t } = useLanguage();
  return (
    <div className="achievement-toast" onClick={onClose}>
      <div className="toast-icon" dangerouslySetInnerHTML={{ __html: achievement.svgIcon }} />
      <div className="toast-content">
        <span className="toast-label">{t('achievement_toast.unlocked')}</span>
        <h4 className="toast-title">{achievement.title}</h4>
      </div>
    </div>
  );
};