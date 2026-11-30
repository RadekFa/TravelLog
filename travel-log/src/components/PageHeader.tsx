import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ChevronLeft } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { canGoBack } from '../utils/navigation';

interface PageHeaderProps {
  title: React.ReactNode;
  eyebrow?: React.ReactNode;
  subtitle?: React.ReactNode;
  // tlačítka vpravo (přidat, nastavení…)
  actions?: React.ReactNode;
  // zobrazí odkaz zpět; true = o krok zpět v historii, řetězec = konkrétní adresa
  back?: boolean | string;
  // kam se vrátit, když v historii aplikace není kam (stránka otevřená přímo odkazem)
  fallback?: string;
}

// jednotná hlavička stránek: velký nadpis ve stylu iOS, volitelný popisek a akce
const PageHeader: React.FC<PageHeaderProps> = ({ title, eyebrow, subtitle, actions, back, fallback = '/map' }) => {
  const navigate = useNavigate();
  const { t } = useLanguage();

  const goBack = () => {
    if (typeof back === 'string') navigate(back);
    // při přímém otevření odkazu není kam se vracet
    else if (canGoBack()) navigate(-1);
    else navigate(fallback);
  };

  return (
    <header className="page-header">
      <div className="page-header-text">
        {back && (
          <button type="button" className="page-back" onClick={goBack}>
            <ChevronLeft size={18} /> {t('common.back')}
          </button>
        )}
        {eyebrow && <p className="page-eyebrow">{eyebrow}</p>}
        <h1>{title}</h1>
        {subtitle && <p className="page-subtitle">{subtitle}</p>}
      </div>
      {actions && <div className="page-header-actions">{actions}</div>}
    </header>
  );
};

export default PageHeader;
