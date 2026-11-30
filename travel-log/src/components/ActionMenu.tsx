import React, { useCallback, useRef, useState, type CSSProperties } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { MoreHorizontal, type LucideIcon } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { floatingPosition, placeBelow, useDismiss } from "../utils/floating";

export interface ActionMenuItem {
  key: string;
  label: string;
  icon?: LucideIcon;
  danger?: boolean;
  // odkaz, nebo akce; akce s potvrzením se nejdřív zeptá přímo v nabídce
  to?: string;
  onSelect?: () => void | Promise<unknown>;
  confirm?: { message: string; confirmLabel: string };
}

interface Props {
  items: ActionMenuItem[];
  label: string;
  align?: "start" | "end";
  className?: string;
  iconSize?: number;
}

// nabídka „⋯“ s akcemi (komentář, příspěvek); vykresluje se nad stránkou, aby ji neořízla karta
const ActionMenu: React.FC<Props> = ({ items, label, align = "end", className, iconSize = 18 }) => {
  const { t } = useLanguage();
  const [open, setOpen] = useState(false);
  const [pending, setPending] = useState<ActionMenuItem | null>(null);
  const [busy, setBusy] = useState(false);
  const [position, setPosition] = useState<{ style: CSSProperties; below: boolean } | null>(null);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);

  const close = useCallback(() => {
    setOpen(false);
    setPending(null);
  }, []);
  useDismiss(open, [triggerRef, menuRef], close);

  if (items.length === 0) return null;

  const toggle = () => {
    if (open) {
      close();
      return;
    }
    const rect = triggerRef.current!.getBoundingClientRect();
    const below = placeBelow(rect, 60 + items.length * 44);
    setPosition({ style: floatingPosition(rect, align, below), below });
    setOpen(true);
  };

  const run = async (item: ActionMenuItem) => {
    if (item.confirm && pending !== item) {
      setPending(item);
      return;
    }
    setBusy(true);
    try {
      await item.onSelect?.();
      close();
    } finally {
      setBusy(false);
    }
  };

  return (
    <>
      <button ref={triggerRef} type="button" className={`action-menu-trigger${className ? ` ${className}` : ""}`}
              onClick={toggle} aria-haspopup="menu" aria-expanded={open} aria-label={label}>
        <MoreHorizontal size={iconSize} />
      </button>
      {open && position && createPortal(
        <div ref={menuRef} className={`action-menu align-${align}${position.below ? " below" : ""}`} style={position.style}
             role="menu" aria-label={label} onClick={(e) => e.stopPropagation()}>
          {pending ? (
            <div className="action-menu-confirm" role="alertdialog" aria-label={pending.confirm!.message}>
              <p>{pending.confirm!.message}</p>
              <div>
                <button type="button" className="btn btn-sm btn-ghost" onClick={() => setPending(null)}>{t('trip_detail.no')}</button>
                <button type="button" className="btn btn-sm btn-danger-solid" onClick={() => run(pending)} disabled={busy} autoFocus>
                  {pending.confirm!.confirmLabel}
                </button>
              </div>
            </div>
          ) : items.map((item) => {
            const Icon = item.icon;
            const content = <>{Icon && <Icon size={16} aria-hidden />}{item.label}</>;
            return item.to ? (
              <Link key={item.key} to={item.to} role="menuitem" className="action-menu-item" onClick={close}>{content}</Link>
            ) : (
              <button key={item.key} type="button" role="menuitem" className={`action-menu-item${item.danger ? " danger" : ""}`}
                      onClick={() => run(item)} disabled={busy}>
                {content}
              </button>
            );
          })}
        </div>,
        document.body,
      )}
    </>
  );
};

export default ActionMenu;
