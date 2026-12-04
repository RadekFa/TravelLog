import React from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { motion } from 'framer-motion';
import { Plus, Settings } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { API_URL } from '../config/api';
import { initialsAvatar } from '../utils/avatar';
import { matchesPath, useMessagesNavItem, useNavItems, useSecondaryNavItems, type NavItem } from './navItems';
import '../styles/componentsStyles/SideNav.scss';

interface SideNavProps {
  onAddTrip: () => void;
}

// postranní panel na počítači: hlavní sekce, další stránky, rychlé přidání cesty a vlastní účet
const SideNav: React.FC<SideNavProps> = ({ onAddTrip }) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { settings } = useSettings();
  const { pathname } = useLocation();
  const navItems = useNavItems();
  const messagesItem = useMessagesNavItem();
  // zprávy hned za přáteli
  const friendsAt = navItems.findIndex((item) => item.to === '/friends');
  const primary = [...navItems.slice(0, friendsAt + 1), messagesItem, ...navItems.slice(friendsAt + 1)];
  const secondary = useSecondaryNavItems();

  // stránka z druhé skupiny (pas, odměny…) nebo nastavení má přednost před obecnější hlavní sekcí
  const ownActive = secondary.some((item) => matchesPath(pathname, item.matches)) || matchesPath(pathname, ['/settings']);
  const isActive = (item: NavItem, isPrimary: boolean) =>
    isPrimary ? !ownActive && matchesPath(pathname, item.matches) : matchesPath(pathname, item.matches);

  const name = user?.fullName || user?.username || t('profile.user_fallback');
  const avatar = settings.profilePictureUrl ? `${API_URL}${settings.profilePictureUrl}` : initialsAvatar(name);

  const renderItem = (item: NavItem, isPrimary: boolean) => {
    const active = isActive(item, isPrimary);
    const Icon = item.icon;
    return (
      <li key={item.to}>
        <Link to={item.to} className={`side-nav-item${active ? ' active' : ''}`}
                 aria-current={active ? 'page' : undefined} title={item.label}>
          {active && <motion.span layoutId="side-nav-pill" className="side-nav-pill"
                                  transition={{ type: 'spring', stiffness: 420, damping: 36 }} />}
          <span className="side-nav-icon">
            <Icon size={21} strokeWidth={active ? 2.4 : 2} />
            {item.badge !== undefined && item.badge > 0 && (
              <span className="menu-badge" aria-label={item.badgeLabel ?? t('bottom_menu.friends_badge', { count: item.badge })}>
                {item.badge > 9 ? '9+' : item.badge}
              </span>
            )}
          </span>
          <span className="side-nav-label">{item.label}</span>
        </Link>
      </li>
    );
  };

  return (
    <aside className="side-nav">
      <Link to="/map" className="side-nav-brand" aria-label={`Travel Log – ${t('bottom_menu.home')}`}>
        <img src="/logo.png" alt="" />
        <span>Travel Log</span>
      </Link>

      <button type="button" className="side-nav-add" onClick={onAddTrip} title={t('main_page.add_trip')}>
        <Plus size={20} strokeWidth={2.4} />
        <span className="side-nav-label">{t('main_page.add_trip')}</span>
      </button>

      <nav className="side-nav-links" aria-label={t('bottom_menu.label')}>
        <ul>{primary.map((item) => renderItem(item, true))}</ul>
        <p className="side-nav-heading">{t('bottom_menu.more')}</p>
        <ul>{secondary.map((item) => renderItem(item, false))}</ul>
      </nav>

      <div className="side-nav-account">
        <Link to="/profile" className="side-nav-user" title={name}>
          <img src={avatar} alt="" />
          <span className="side-nav-user-text">
            <strong>{name}</strong>
            {user?.username && <small>@{user.username}</small>}
          </span>
        </Link>
        <NavLink to="/settings" className={({ isActive: on }) => `side-nav-settings${on ? ' active' : ''}`}
                 aria-label={t('bottom_menu.settings')} title={t('bottom_menu.settings')}>
          <Settings size={20} />
        </NavLink>
      </div>
    </aside>
  );
};

export default SideNav;
