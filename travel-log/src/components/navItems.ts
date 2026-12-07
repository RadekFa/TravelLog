import type React from 'react';
import { Compass, Earth, MessageCircle, ShieldCheck, Trophy, UserRound, Users } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { useFriends } from '../context/FriendsContext';
import { useAuth } from '../context/AuthContext';
import { useMessages } from '../context/MessagesContext';

export interface NavItem {
  to: string;
  label: string;
  icon: React.ComponentType<{ size?: number; strokeWidth?: number }>;
  // další stránky, na kterých má položka svítit (detail země patří k objevování apod.)
  matches: string[];
  badge?: number;
  // popisek odznaku pro čtečky (výchozí: žádosti o sledování)
  badgeLabel?: string;
}

export const matchesPath = (pathname: string, prefixes: string[]) =>
  prefixes.some((prefix) => pathname === prefix || pathname.startsWith(prefix + '/'));

// záložky uvnitř sekcí: adresa a klíč popisku (všechny záložky sekce svítí v hlavní navigaci jako jedna položka)
export const SECTION_TABS = {
  explore: [
    { to: '/countries', label: 'sections.countries' },
    { to: '/next', label: 'sections.next' },
    { to: '/wishlist', label: 'sections.wishlist' },
    { to: '/routes', label: 'sections.routes' },
  ],
  game: [
    { to: '/passport', label: 'sections.passport' },
    { to: '/achievements', label: 'sections.achievements' },
    { to: '/rewards', label: 'sections.rewards' },
    { to: '/quiz', label: 'sections.quiz' },
  ],
} as const;

export type Section = keyof typeof SECTION_TABS;

const sectionPaths = (section: Section) => SECTION_TABS[section].map((tab) => tab.to as string);

/*
hlavní sekce aplikace – stejné pro spodní menu na telefonu i postranní panel na počítači
- Domů: moje mapa a cesty
- Objevovat: státy, Kam příště, seznam přání a trasy (vše k plánování)
- Komunita: aktivita přátel, lidé a žebříček
- Hra: cestovní pas, úspěchy s výzvami, odměny a kvíz
- Profil: já jako cestovatel (na telefonu se z něj otevírá i nastavení)
*/
export const useNavItems = (): NavItem[] => {
  const { t } = useLanguage();
  const { incomingRequests } = useFriends();
  const { user } = useAuth();

  const items: NavItem[] = [
    { to: '/map', label: t('bottom_menu.home'), icon: Earth, matches: ['/map', '/trips'] },
    { to: '/countries', label: t('bottom_menu.explore'), icon: Compass, matches: [...sectionPaths('explore'), '/country'] },
    // odznak: žádosti o sledování čekající na mé schválení
    { to: '/friends', label: t('bottom_menu.community'), icon: Users, matches: ['/friends', '/users'], badge: incomingRequests },
    { to: '/passport', label: t('bottom_menu.game'), icon: Trophy, matches: sectionPaths('game') },
    { to: '/profile', label: t('bottom_menu.profile'), icon: UserRound, matches: ['/profile', '/settings'] },
  ];
  if (user?.role === 'ROLE_ADMIN') {
    items.push({ to: '/admin', label: t('bottom_menu.admin'), icon: ShieldCheck, matches: ['/admin'] });
  }
  return items;
};

// zprávy: na počítači položka v panelu, na telefonu čip vedle zvonečku (spodní menu má jen pět sekcí)
export const useMessagesNavItem = (): NavItem => {
  const { t } = useLanguage();
  const { unread } = useMessages();
  const count = unread.messages + unread.requests;
  return {
    to: '/messages', label: t('messages.title'), icon: MessageCircle, matches: ['/messages'],
    badge: count, badgeLabel: t('messages.badge', { count }),
  };
};
