import React, { useRef } from 'react';
import { Link, useLocation } from 'react-router-dom';
import '../styles/componentsStyles/BottomMenu.scss';
import { useLanguage } from '../context/LanguageContext';
import { matchesPath, useNavItems } from './navItems';
import { useSlidingPill } from '../utils/useSlidingPill';

// plovoucí "ostrůvek" s hlavní navigací na telefonu a tabletu (na počítači ho nahrazuje postranní panel)
const BottomMenu: React.FC = () => {
  const { t } = useLanguage();
  const { pathname } = useLocation();
  const items = useNavItems();
  const islandRef = useRef<HTMLDivElement>(null);
  const pillRef = useSlidingPill(islandRef, pathname);

  return (
    <nav className="bottom-menu" aria-label={t('bottom_menu.label')}>
      <div className="bottom-menu-island" ref={islandRef}>
        {/* zvýraznění aktivní položky se mezi položkami plynule přesouvá */}
        <span className="bottom-menu-pill" ref={pillRef} aria-hidden="true" />
        {items.map((item) => {
          const active = matchesPath(pathname, item.matches);
          const Icon = item.icon;
          return (
            <Link key={item.to} to={item.to} className={`bottom-menu-item${active ? ' active' : ''}`}
                     aria-current={active ? 'page' : undefined} aria-label={item.label}>
              <span className="bottom-menu-icon">
                <Icon size={22} strokeWidth={active ? 2.4 : 2} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="menu-badge" aria-label={t('bottom_menu.friends_badge', { count: item.badge })}>
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </span>
              <span className="bottom-menu-label">{item.label}</span>
            </Link>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomMenu;
