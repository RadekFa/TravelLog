// Poloha plovoucí bubliny nebo nabídky u tlačítka. Vykresluje se mimo kartu (portál, position: fixed),
// aby ji neořízly karty se zaoblenými rohy (overflow: hidden). Když nad tlačítkem není místo, otevře se pod ním.
import { useEffect, type CSSProperties, type RefObject } from 'react';

export type FloatingAlign = 'start' | 'center' | 'end';

export const floatingPosition = (rect: DOMRect, align: FloatingAlign, below: boolean): CSSProperties => {
  const style: CSSProperties = below ? { top: rect.bottom + 10 } : { bottom: window.innerHeight - rect.top + 10 };
  if (align === 'center') {
    style.left = rect.left + rect.width / 2;
    style.transform = 'translateX(-50%)';
  } else if (align === 'end') {
    style.right = Math.max(8, window.innerWidth - rect.right - 6);
  } else {
    style.left = Math.max(8, rect.left - 6);
  }
  return style;
};

// nad tlačítkem musí být aspoň tolik místa, jinak se plovoucí prvek otevře pod ním
export const placeBelow = (rect: DOMRect, neededHeight: number) => rect.top < neededHeight + 16;

// zavření kliknutím mimo, klávesou Escape a při posunu stránky (poloha by přestala sedět)
export const useDismiss = (open: boolean, refs: RefObject<HTMLElement | null>[], onClose: () => void) => {
  useEffect(() => {
    if (!open) return;
    const outside = (e: MouseEvent) => {
      if (!refs.some((ref) => ref.current?.contains(e.target as Node))) onClose();
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    const onScroll = (e: Event) => {
      if (!refs.some((ref) => ref.current?.contains(e.target as Node))) onClose();
    };
    document.addEventListener('mousedown', outside);
    document.addEventListener('keydown', onKey);
    window.addEventListener('scroll', onScroll, true);
    window.addEventListener('resize', onClose);
    return () => {
      document.removeEventListener('mousedown', outside);
      document.removeEventListener('keydown', onKey);
      window.removeEventListener('scroll', onScroll, true);
      window.removeEventListener('resize', onClose);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, onClose]);
};
