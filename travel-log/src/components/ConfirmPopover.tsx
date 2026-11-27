import React, { useEffect, useRef, useState } from 'react';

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

// potvrzení akce v bublině nad tlačítkem (mazání, blokace…); zavírá se klikem mimo nebo klávesou Escape
const ConfirmPopover: React.FC<Props> = ({ message, confirmLabel, cancelLabel, onConfirm, renderTrigger, align = 'center', danger = true }) => {
  const [open, setOpen] = useState(false);
  const [busy, setBusy] = useState(false);
  const anchorRef = useRef<HTMLSpanElement>(null);

  useEffect(() => {
    if (!open) return;
    const onPointer = (e: MouseEvent) => {
      if (anchorRef.current && !anchorRef.current.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') setOpen(false); };
    document.addEventListener('mousedown', onPointer);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onPointer);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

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
      {renderTrigger(() => setOpen((value) => !value), open)}
      {open && (
        <span className={`confirm-popover align-${align}`} role="alertdialog" aria-label={message}>
          <span className="confirm-message">{message}</span>
          <span className="confirm-buttons">
            <button type="button" className="btn btn-sm btn-ghost" onClick={() => setOpen(false)}>{cancelLabel}</button>
            <button type="button" className={`btn btn-sm ${danger ? 'btn-danger-solid' : 'btn-primary'}`} onClick={confirm}
                    disabled={busy} autoFocus>
              {confirmLabel}
            </button>
          </span>
        </span>
      )}
    </span>
  );
};

export default ConfirmPopover;
