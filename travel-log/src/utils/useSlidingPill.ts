import { useLayoutEffect, useRef, type RefObject } from 'react';

/*
zvýraznění aktivní položky navigace, které se mezi položkami plynule přesouvá
- jeden prvek v kontejneru, poloha a rozměr se změří z aktivního odkazu (aria-current="page")
- pohyb obstará CSS přechod, takže navigace nepotřebuje knihovnu animací (ta by se jinak
  načítala na každé stránce po přihlášení)
- offsetLeft/offsetTop nepočítají s transformací, takže měření nerozhodí ani úvodní animace menu;
  kontejner proto musí mít position: relative
*/
export function useSlidingPill(containerRef: RefObject<HTMLElement | null>, activeKey: string) {
  const pillRef = useRef<HTMLSpanElement>(null);
  const shown = useRef(false);

  useLayoutEffect(() => {
    const container = containerRef.current;
    const pill = pillRef.current;
    if (!container || !pill) return;

    const place = (animate: boolean) => {
      const active = container.querySelector<HTMLElement>('[aria-current="page"]');
      if (!active) {
        pill.style.opacity = '0';
        shown.current = false;
        return;
      }
      // poprvé (nebo po skrytí a při změně velikosti) skočí rovnou na místo
      const jump = !animate || !shown.current;
      if (jump) pill.style.transition = 'none';
      pill.style.transform = `translate(${active.offsetLeft}px, ${active.offsetTop}px)`;
      pill.style.width = `${active.offsetWidth}px`;
      pill.style.height = `${active.offsetHeight}px`;
      pill.style.opacity = '1';
      if (jump) {
        void pill.offsetWidth; // vynutí vykreslení bez přechodu
        pill.style.transition = '';
      }
      shown.current = true;
    };

    place(true);
    if (typeof ResizeObserver === 'undefined') return;
    // jiný jazyk nebo šířka okna mění rozměry položek; první hlášení přijde hned po observe(), to se přeskočí
    let initial = true;
    const observer = new ResizeObserver(() => {
      if (initial) initial = false;
      else place(false);
    });
    observer.observe(container);
    return () => observer.disconnect();
  }, [containerRef, activeKey]);

  return pillRef;
}
