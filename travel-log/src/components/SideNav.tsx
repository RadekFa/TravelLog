import React, { useRef } from 'react';
import { Link, NavLink, useLocation } from 'react-router-dom';
import { Plus, Settings } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { API_URL } from '../config/api';
import { initialsAvatar } from '../utils/avatar';
import { matchesPath, useMessagesNavItem, useNavItems, type NavItem } from './navItems';
import { useSlidingPill } from '../utils/useSlidingPill';
import '../styles/componentsStyles/SideNav.scss';

interface SideNavProps {
  onAddTrip: () => void;
}

// postranní panel na počítači: hlavní sekce (stejné jako spodní menu na telefonu) se zprávami, rychlé přidání cesty a vlastní účet
const SideNav: React.FC<SideNavProps> = ({ onAddTrip }) => {
  const { t } = useLanguage();
  const { user } = useAuth();
  const { settings } = useSettings();
  const { pathname } = useLocation();
  const navItems = useNavItems();
  const messagesItem = useMessagesNavItem();
  const linksRef = useRef<HTMLElement>(null);
  const pillRef = useSlidingPill(linksRef, pathname);
  // zprávy hned za komunitou
  const communityAt = navItems.findIndex((item) => item.to === '/friends');
  const items = [...navItems.slice(0, communityAt + 1), messagesItem, ...navItems.slice(communityAt + 1)];

  // nastavení má v panelu vlastní tlačítko, Profil při něm nesvítí
  const onSettings = matchesPath(pathname, ['/settings']);
  const isActive = (item: NavItem) => !onSettings && matchesPath(pathname, item.matches);

  const name = user?.fullName || user?.username || t('profile.user_fallback');
  const avatar = settings.profilePictureUrl ? `${API_URL}${settings.profilePictureUrl}` : initialsAvatar(name);

  const renderItem = (item: NavItem) => {
    const active = isActive(item);
    const Icon = item.icon;
    return (
      <li key={item.to}>
        <Link to={item.to} className={`side-nav-item${active ? ' active' : ''}`}
                 aria-current={active ? 'page' : undefined} title={item.label}>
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

      <nav className="side-nav-links" ref={linksRef} aria-label={t('bottom_menu.label')}>
        <span className="side-nav-pill" ref={pillRef} aria-hidden="true" />
        <ul>{items.map(renderItem)}</ul>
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
