import { useSyncExternalStore } from 'react';

// rozložení pro počítač – stejná hranice jako postranní panel v SCSS (design.scss, SideNav.scss)
export const DESKTOP_QUERY = '(min-width: 1024px)';

const hasMatchMedia = () => typeof window !== 'undefined' && typeof window.matchMedia === 'function';

// odpovídá-li okno dotazu (mění se při změně velikosti okna); bez matchMedia (testy) vrací false
export const useMediaQuery = (query: string): boolean =>
  useSyncExternalStore(
    (onChange) => {
      if (!hasMatchMedia()) return () => {};
      const list = window.matchMedia(query);
      list.addEventListener('change', onChange);
      return () => list.removeEventListener('change', onChange);
    },
    () => hasMatchMedia() && window.matchMedia(query).matches,
    () => false,
  );

export const useIsDesktop = () => useMediaQuery(DESKTOP_QUERY);
