import React from 'react';
import { Link, useLocation } from 'react-router-dom';
import { useLanguage } from '../context/LanguageContext';
import { matchesPath, SECTION_TABS, type Section } from './navItems';
import '../styles/componentsStyles/SectionTabs.scss';

interface Props {
  section: Section;
}

/*
záložky sekce (Objevovat, Hra) nad obsahem stránky
- každá záložka je samostatná stránka s vlastní adresou, takže fungují odkazy, historie i obnovení stránky
- stojí nahoře, aby se při přepínání neposouvaly podle výšky hlavičky stránky
*/
const SectionTabs: React.FC<Props> = ({ section }) => {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const label = t(`bottom_menu.${section}`);

  return (
    <nav className="segmented section-tabs" aria-label={label}>
      {SECTION_TABS[section].map((tab) => {
        const active = matchesPath(pathname, [tab.to]);
        return (
          <Link key={tab.to} to={tab.to} className={active ? 'active' : ''} aria-current={active ? 'page' : undefined}>
            {t(tab.label)}
          </Link>
        );
      })}
    </nav>
  );
};

export default SectionTabs;
