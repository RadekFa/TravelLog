import React from 'react';
import { NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Compass, Earth, Route, ShieldCheck, UserRound, Users } from 'lucide-react';
import DartIcon from './DartIcon';
import '../styles/componentsStyles/BottomMenu.scss';
import { useLanguage } from '../context/LanguageContext';
import { useFriends } from '../context/FriendsContext';
import { useAuth } from '../context/AuthContext';

interface MenuItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  // další stránky, na kterých má položka svítit (detail země patří k objevování apod.)
  matches: string[];
  badge?: number;
}

// plovoucí "ostrůvek" s hlavní navigací; administrátor má navíc vstup do administrace
const BottomMenu: React.FC = () => {
  const { t } = useLanguage();
  const { incomingRequests } = useFriends();
  const { user } = useAuth();
  const { pathname } = useLocation();

  const items: MenuItem[] = [
    { to: '/map', label: t('bottom_menu.home'), icon: Earth, matches: ['/map', '/trips'] },
    { to: '/countries', label: t('bottom_menu.explore'), icon: Compass, matches: ['/countries', '/country'] },
    { to: '/next', label: t('bottom_menu.next'), icon: DartIcon, matches: ['/next'] },
    { to: '/routes', label: t('bottom_menu.routes'), icon: Route, matches: ['/routes'] },
    { to: '/friends', label: t('bottom_menu.friends'), icon: Users, matches: ['/friends', '/users'], badge: incomingRequests },
    { to: '/profile', label: t('bottom_menu.profile'), icon: UserRound, matches: ['/profile', '/settings'] },
  ];
  if (user?.role === 'ROLE_ADMIN') {
    items.push({ to: '/admin', label: t('bottom_menu.admin'), icon: ShieldCheck, matches: ['/admin'] });
  }

  const isActive = (item: MenuItem) => item.matches.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/'));

  return (
    <nav className="bottom-menu" aria-label={t('bottom_menu.label')}>
      <div className="bottom-menu-island">
        {items.map((item) => {
          const active = isActive(item);
          const Icon = item.icon;
          return (
            <NavLink key={item.to} to={item.to} className={`bottom-menu-item${active ? ' active' : ''}`}
                     aria-current={active ? 'page' : undefined}>
              {/* zvýraznění aktivní položky se mezi položkami plynule přesouvá */}
              {active && <motion.span layoutId="bottom-menu-pill" className="bottom-menu-pill"
                                      transition={{ type: 'spring', stiffness: 420, damping: 34 }} />}
              <span className="bottom-menu-icon">
                <Icon size={22} strokeWidth={active ? 2.4 : 2} />
                {item.badge !== undefined && item.badge > 0 && (
                  <span className="menu-badge" aria-label={t('bottom_menu.friends_badge', { count: item.badge })}>
                    {item.badge > 9 ? '9+' : item.badge}
                  </span>
                )}
              </span>
              <span className="bottom-menu-label">{item.label}</span>
            </NavLink>
          );
        })}
      </div>
    </nav>
  );
};

export default BottomMenu;
