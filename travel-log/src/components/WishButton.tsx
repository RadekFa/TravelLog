import React, { useState } from "react";
import { Heart } from "lucide-react";
import { useWishlist } from "../context/WishlistContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import "../styles/componentsStyles/Wishlist.scss";

interface Props {
  isoCode: string;
  // glass: na fotce (hero, karta státu), soft: na běžném pozadí
  variant?: 'glass' | 'soft';
  // jen ikona bez textu (malé karty)
  compact?: boolean;
}

// srdíčko „Chci navštívit“: přidá nebo odebere stát ze seznamu přání
const WishButton: React.FC<Props> = ({ isoCode, variant = 'soft', compact = false }) => {
  const { codes, toggle } = useWishlist();
  const { t } = useLanguage();
  const { showAlert } = useAlertToast();
  const [busy, setBusy] = useState(false);
  const [burst, setBurst] = useState(0);
  const active = codes.has(isoCode);
  const label = active ? t('wishlist.on_list') : t('wishlist.add');

  const handleClick = async (e: React.MouseEvent) => {
    // tlačítko bývá uvnitř odkazu (karta státu) – kliknutí nesmí otevřít detail
    e.preventDefault();
    e.stopPropagation();
    if (busy) return;
    setBusy(true);
    try {
      await toggle(isoCode);
      if (!active) setBurst(Date.now());
    } catch {
      showAlert(t('common.action_failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  return (
    <button type="button" className={`wish-button wish-${variant}${active ? ' active' : ''}${compact ? ' compact' : ''}`}
            onClick={handleClick} aria-pressed={active} aria-label={label} title={label} disabled={busy}>
      <span className="wish-heart">
        <Heart size={compact ? 16 : 17} strokeWidth={2.4} />
        {burst > 0 && <span key={burst} className="wish-burst" aria-hidden="true">{Array.from({ length: 6 }, (_, i) => <i key={i} />)}</span>}
      </span>
      {!compact && <span>{label}</span>}
    </button>
  );
};

export default WishButton;
