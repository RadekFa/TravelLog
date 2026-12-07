import React, { useEffect, useRef, type ReactNode } from 'react';
import { createPortal } from 'react-dom';
import '../styles/componentsStyles/Modal.scss';

interface ModalProps {
  onClose: () => void;
  // id nadpisu dialogu (aria-labelledby)
  labelledBy: string;
  // třída panelu: "dialog" (malé okno uprostřed) nebo "sheet" (velký formulář, na telefonu vyjede zespodu)
  className: string;
  // velký formulář: na telefonu se panel přichytí ke spodnímu okraji
  sheet?: boolean;
  // panel jako formulář (odeslání Enterem)
  onSubmit?: (e: React.FormEvent<HTMLFormElement>) => void;
  // zavření kliknutím vedle panelu (u rozpracované úpravy fotky se nehodí)
  closeOnBackdrop?: boolean;
  children: ReactNode;
}

// otevřené dialogy odspodu nahoru: Escape zavře jen ten nejvyšší
const openModals: symbol[] = [];
// posouvání stránky před otevřením prvního dialogu
let bodyOverflow = '';

const FOCUSABLE = 'a[href], button:not([disabled]), input:not([disabled]), select:not([disabled]), textarea:not([disabled]), [tabindex]:not([tabindex="-1"])';

/*
společný rámeček všech modálních oken
- vykreslí se do <body>, takže ho neořízne ani nepřekryje rodič
- zavírá se Escapem nebo kliknutím vedle panelu, stránka pod ním se neposouvá
- fokus zůstává v okně (Tab dokola) a po zavření se vrátí na prvek, který okno otevřel
*/
const Modal: React.FC<ModalProps> = ({ onClose, labelledBy, className, sheet, onSubmit, closeOnBackdrop = true, children }) => {
  const panelRef = useRef<HTMLElement>(null);
  // aktuální onClose bez nového navázání událostí při každém vykreslení rodiče
  const closeRef = useRef(onClose);
  useEffect(() => { closeRef.current = onClose; });

  useEffect(() => {
    const id = Symbol('modal');
    openModals.push(id);
    const opener = document.activeElement as HTMLElement | null;
    const panel = panelRef.current;
    // pokud si fokus nevzal žádný prvek uvnitř (autoFocus), dostane ho panel, aby čtečka ohlásila nadpis
    if (panel && !panel.contains(document.activeElement)) panel.focus();

    const onKey = (e: KeyboardEvent) => {
      if (openModals[openModals.length - 1] !== id) return;
      if (e.key === 'Escape') {
        e.stopPropagation();
        closeRef.current();
      } else if (e.key === 'Tab' && panel) {
        const items = Array.from(panel.querySelectorAll<HTMLElement>(FOCUSABLE)).filter((el) => el.offsetParent !== null);
        if (items.length === 0) { e.preventDefault(); return; }
        const first = items[0], last = items[items.length - 1];
        if (e.shiftKey && (document.activeElement === first || document.activeElement === panel)) { e.preventDefault(); last.focus(); }
        else if (!e.shiftKey && document.activeElement === last) { e.preventDefault(); first.focus(); }
      }
    };
    document.addEventListener('keydown', onKey);
    if (openModals.length === 1) {
      bodyOverflow = document.body.style.overflow;
      document.body.style.overflow = 'hidden';
    }

    return () => {
      document.removeEventListener('keydown', onKey);
      openModals.splice(openModals.indexOf(id), 1);
      if (openModals.length === 0) document.body.style.overflow = bodyOverflow;
      if (opener && document.contains(opener)) opener.focus();
    };
  }, []);

  const panelProps = {
    className,
    role: 'dialog',
    'aria-modal': true,
    'aria-labelledby': labelledBy,
    tabIndex: -1,
  } as const;

  return createPortal(
    <div className={`modal-overlay${sheet ? ' modal-overlay-sheet' : ''}`}
         onMouseDown={(e) => { if (closeOnBackdrop && e.target === e.currentTarget) closeRef.current(); }}>
      {onSubmit
        ? <form {...panelProps} ref={panelRef as React.RefObject<HTMLFormElement>} onSubmit={onSubmit}>{children}</form>
        : <div {...panelProps} ref={panelRef as React.RefObject<HTMLDivElement>}>{children}</div>}
    </div>,
    document.body,
  );
};

export default Modal;
