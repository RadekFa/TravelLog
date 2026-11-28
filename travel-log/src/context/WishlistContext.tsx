import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useAuth } from './AuthContext';
import { useTrips, type UnlockedAchievement } from './TripContext';
import { useAchievementToast } from './AchievementToastContext';
import { useLanguage } from './LanguageContext';
import { achievementIcons, fallbackAchievementIcon } from '../data/achievementIcons';
import { wishlistApi, type WishlistItem } from '../services/wishlistApi';
import { fulfilledOn } from '../utils/wishlist';

// položka seznamu se stavem splnění dopočítaným z aktuálních cest (bez dalšího dotazu po zápisu cesty)
export interface WishlistEntry extends WishlistItem {
  fulfilled: boolean;
}

interface WishlistContextType {
  items: WishlistEntry[];
  codes: Set<string>;
  fulfilledCount: number;
  // přidá nebo odebere stát; nově získané úspěchy rovnou oznámí a vrátí
  toggle: (code: string) => Promise<UnlockedAchievement[]>;
  loading: boolean;
}

// výchozí hodnota pro komponenty mimo provider (např. v testech): prázdný seznam
const EMPTY: WishlistContextType = {
  items: [], codes: new Set(), fulfilledCount: 0, toggle: async () => [], loading: false,
};

const WishlistContext = createContext<WishlistContextType>(EMPTY);

export const WishlistProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { token } = useAuth();
  const { trips } = useTrips();
  const { showAchievement } = useAchievementToast();
  const { t } = useLanguage();
  const [raw, setRaw] = useState<WishlistItem[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    let ignore = false;
    wishlistApi.list(token)
      .then((data) => { if (!ignore) setRaw(data); })
      .catch((err) => console.error('Wishlist load failed:', err))
      .finally(() => { if (!ignore) setLoading(false); });
    return () => { ignore = true; };
  }, [token]);

  const items = useMemo(() => raw.map((item) => {
    const date = fulfilledOn(item, trips);
    return { ...item, fulfilledOn: date, fulfilled: date !== null };
  }), [raw, trips]);
  const codes = useMemo(() => new Set(raw.map((item) => item.countryCode)), [raw]);

  const toggle = useCallback(async (code: string) => {
    if (codes.has(code)) {
      setRaw(await wishlistApi.remove(token, code));
      return [];
    }
    const result = await wishlistApi.add(token, code);
    setRaw(result.items);
    result.newlyUnlocked.forEach((achievement) => showAchievement({
      code: achievement.code,
      title: t(`achievements.${achievement.code}.title`),
      svgIcon: achievementIcons[achievement.code] ?? fallbackAchievementIcon,
    }));
    return result.newlyUnlocked;
  }, [codes, token, showAchievement, t]);

  const value = useMemo(() => ({
    items, codes, fulfilledCount: items.filter((i) => i.fulfilled).length, toggle, loading,
  }), [items, codes, toggle, loading]);

  return <WishlistContext.Provider value={value}>{children}</WishlistContext.Provider>;
};

export const useWishlist = () => useContext(WishlistContext);
