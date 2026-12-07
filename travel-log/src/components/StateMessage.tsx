import React from 'react';
import { CloudOff, RotateCw } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';

/*
jednotné stavy obsahu napříč aplikací
- LoadingState: načítání (nenápadný text s kroužkem; čtečky ho oznámí)
- ErrorState: načtení selhalo, s tlačítkem „Zkusit znovu“
- EmptyState: nic k zobrazení – ikona, nadpis, text a případná akce
*/

export const LoadingState: React.FC<{ text?: string; className?: string }> = ({ text, className }) => {
  const { t } = useLanguage();
  return (
    <div className={`state-loading ${className ?? ''}`} role="status">
      <span className="state-spinner" aria-hidden />
      {text ?? t('common.loading')}
    </div>
  );
};

interface ErrorStateProps {
  text?: string;
  onRetry?: () => void;
  className?: string;
}

export const ErrorState: React.FC<ErrorStateProps> = ({ text, onRetry, className }) => {
  const { t } = useLanguage();
  return (
    <div className={`card empty-state state-error ${className ?? ''}`} role="alert">
      <span className="empty-icon"><CloudOff size={26} aria-hidden /></span>
      <p>{text ?? t('common.load_failed')}</p>
      {onRetry && (
        <button type="button" className="btn btn-secondary btn-sm" onClick={onRetry}>
          <RotateCw size={16} aria-hidden /> {t('common.retry')}
        </button>
      )}
    </div>
  );
};

interface EmptyStateProps {
  icon: React.ReactNode;
  title?: string;
  text: React.ReactNode;
  action?: React.ReactNode;
  // compact = bez karty a s menším odsazením (uvnitř jiné karty nebo seznamu)
  compact?: boolean;
  className?: string;
}

export const EmptyState: React.FC<EmptyStateProps> = ({ icon, title, text, action, compact, className }) => (
  <div className={`${compact ? 'empty-state compact' : 'card empty-state'} ${className ?? ''}`}>
    <span className="empty-icon" aria-hidden>{icon}</span>
    {title && <h3>{title}</h3>}
    <p>{text}</p>
    {action}
  </div>
);
