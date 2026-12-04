import type React from 'react';
import { BookUser, Compass, Earth, Gamepad2, Gift, Route, ShieldCheck, UserRound, Users } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useFriends } from '../context/FriendsContext';
import { useAuth } from '../context/AuthContext';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  // další stránky, na kterých má položka svítit (detail země patří k objevování apod.)
  matches: string[];
  badge?: number;
}

export const matchesPath = (pathname: string, prefixes: string[]) =>
  prefixes.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/'));

// hlavní sekce aplikace – stejné pro spodní menu na telefonu i postranní panel na počítači
export const useNavItems = (): NavItem[] => {
  const { t } = useLanguage();
  const { incomingRequests } = useFriends();
  const { user } = useAuth();

  const items: NavItem[] = [
    { to: '/map', label: t('bottom_menu.home'), icon: Earth, matches: ['/map', '/trips'] },
    { to: '/countries', label: t('bottom_menu.explore'), icon: Compass, matches: ['/countries', '/country', '/next', '/quiz'] },
    { to: '/routes', label: t('bottom_menu.routes'), icon: Route, matches: ['/routes'] },
    // odznak: žádosti o sledování čekající na mé schválení
    { to: '/friends', label: t('bottom_menu.friends'), icon: Users, matches: ['/friends', '/users'], badge: incomingRequests },
    { to: '/profile', label: t('bottom_menu.profile'), icon: UserRound, matches: ['/profile', '/settings', '/passport', '/rewards'] },
  ];
  if (user?.role === 'ROLE_ADMIN') {
    items.push({ to: '/admin', label: t('bottom_menu.admin'), icon: ShieldCheck, matches: ['/admin'] });
  }
  return items;
};

// stránky, které se na telefonu otevírají z profilu nebo objevování; na počítači je na ně místo přímo v panelu
export const useSecondaryNavItems = (): NavItem[] => {
  const { t } = useLanguage();
  return [
    { to: '/passport', label: t('passport.title'), icon: BookUser, matches: ['/passport'] },
    { to: '/rewards', label: t('rewards.title'), icon: Gift, matches: ['/rewards'] },
    { to: '/quiz', label: t('quiz.title'), icon: Gamepad2, matches: ['/quiz'] },
  ];
};
