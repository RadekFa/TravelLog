import React, { useCallback, useRef, useState, type CSSProperties } from 'react';
import { createPortal } from 'react-dom';
import { floatingPosition, placeBelow, useDismiss } from '../utils/floating';

interface Props {
  message: string;
  confirmLabel: string;
  cancelLabel: string;
  onConfirm: () => void | Promise<unknown>;
  // tlačítko, které bublinu otevírá (dostane funkci pro otevření/zavření a stav)
  renderTrigger: (toggle: () => void, open: boolean) => React.ReactNode;
  // zarovnání bubliny vůči tlačítku (u tlačítek u pravého okraje "end", aby bublina nepřetekla)
  align?: 'center' | 'end' | 'start';
  danger?: boolean;
}

// potvrzení akce v bublině u tlačítka (mazání, blokace…); zavírá se klikem mimo, klávesou Escape nebo posunem stránky
// bublina se vykresluje nad stránkou, takže ji neořízne karta s overflow: hidden (např. hlavička profilu)
const ConfirmPopover: React.FC<Props> = ({ message, confirmLabel, cancelLabel, onConfirm, renderTrigger, align = 'center', danger = true }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const [position, setPosition] = useState<{ style: CSSProperties; below: boolean } | null>(null);
  const anchorRef = useRef<HTMLSpanElement>(null);
  const popoverRef = useRef<HTMLSpanElement>(null);

  const close = useCallback(() => setOpen(false), []);
  useDismiss(open, [anchorRef, popoverRef], close);

  const toggle = () => {
    if (open) {
      setOpen(false);
      return;
    }
    const rect = anchorRef.current!.getBoundingClientRect();
    const below = placeBelow(rect, 130);
    setPosition({ style: floatingPosition(rect, align, below), below });
    setOpen(true);
  };

  const confirm = async () => {
    setBusy(true);
    try {
      await onConfirm();
      setOpen(false);
    } finally {
      setBusy(false);
    }
  };

  return (
    <span className="confirm-anchor" ref={anchorRef}>
      {renderTrigger(toggle, open)}
      {open && position && createPortal(
        <span ref={popoverRef} className={`confirm-popover floating align-${align}${position.below ? ' below' : ''}`}
              style={position.style} role="alertdialog" aria-label={message} onClick={(e) => e.stopPropagation()}>
          <span className="confirm-message">{message}</span>
          <span className="confirm-buttons">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen(false)}>{cancelLabel}</button>
            <button type="button" className={`btn btn-sm ${danger ? 'btn-danger-solid' : 'btn-primary'}`} onClick={confirm}
                    disabled={busy} autoFocus>
              {confirmLabel}
            </button>
          </span>
        </span>,
        document.body,
      )}
    </span>
  );
};

export default ConfirmPopover;
