import React from "react";
import { Link } from "react-router-dom";
import { Compass, Heart, PartyPopper, Sparkles, X } from "lucide-react";
import { useWishlist } from "../context/WishlistContext";
import { useLanguage } from "../context/LanguageContext";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { fromIsoDate } from "../utils/date";
import { nextDreamMilestone } from "../utils/wishlist";
import { XP_RULES } from "../services/gamificationApi";
import DartIcon from "./DartIcon";
import "../styles/componentsStyles/Wishlist.scss";

// seznam přání na profilu: sny čekající na splnění a splněné sny s razítkem
const Wishlist: React.FC = () => {
  const { items, fulfilledCount, toggle, loading } = useWishlist();
  const { t, plural, lang } = useLanguage();
  if (loading) return null;

  const milestone = nextDreamMilestone(fulfilledCount);
  // nesplněné sny napřed (nejnovější nahoře), splněné na konci
  const sorted = [...items].sort((a, b) => Number(a.fulfilled) - Number(b.fulfilled));
  const percent = items.length ? Math.round((fulfilledCount / items.length) * 100) : 0;

  return (
    <section className="wishlist-section">
      <div className="section-title">
        <h2><Heart size={20} className="wishlist-title-icon" /> {t('wishlist.title')}</h2>
        {items.length > 0 && <span className="chip chip-accent">{t('wishlist.fulfilled_of', { done: fulfilledCount, total: items.length })}</span>}
      </div>

      {items.length === 0 ? (
        <div className="card wishlist-empty">
          <span className="wishlist-empty-art" aria-hidden="true"><Heart size={30} /></span>
          <div>
            <h3>{t('wishlist.empty_title')}</h3>
            <p>{t('wishlist.empty_text', { xp: XP_RULES.dreams })}</p>
          </div>
          <div className="wishlist-empty-actions">
            <Link to="/countries" className="btn btn-secondary"><Compass size={17} /> {t('wishlist.browse')}</Link>
            <Link to="/next" className="btn btn-primary"><DartIcon size={17} /> {t('bottom_menu.next')}</Link>
          </div>
        </div>
      ) : (
        <>
          <div className="card wishlist-progress">
            <div className="wishlist-progress-bar" role="progressbar" aria-valuemin={0} aria-valuemax={items.length} aria-valuenow={fulfilledCount}
                 aria-label={t('wishlist.title')}>
              <span style={{ width: `${percent}%` }} />
            </div>
            <p>
              <Sparkles size={15} />
              {milestone
                ? plural('wishlist.next_milestone', milestone.remaining)
                : t('wishlist.all_milestones')}
              <strong>{t('wishlist.xp_per_dream', { xp: XP_RULES.dreams })}</strong>
            </p>
          </div>

          <ul className="wishlist-grid">
            {sorted.map((item, index) => (
              <li key={item.countryCode} className={`wish-card${item.fulfilled ? ' fulfilled' : ''}`}
                  style={{ animationDelay: `${Math.min(index, 12) * 0.04}s` }}>
                <Link to={`/country/${item.countryCode}`} className="wish-card-link">
                  <picture>
                    <source srcSet={countryImage(item.countryCode, 'avif')} type="image/avif" />
                    <img src={countryImage(item.countryCode, 'webp')} alt="" loading="lazy" />
                  </picture>
                  <span className="wish-card-shade" />
                  <img className="wish-card-flag" src={countryFlag(item.countryCode)} alt="" />
                  <span className="wish-card-text">
                    <strong>{t(`countries.${item.countryCode}`)}</strong>
                    <small>
                      {item.fulfilled
                        ? t('wishlist.fulfilled_on', { date: fromIsoDate(item.fulfilledOn)!.toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }) })
                        : t('wishlist.added_on', { date: new Date(item.createdAt).toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }) })}
                    </small>
                  </span>
                  {item.fulfilled && (
                    <span className="wish-stamp" aria-hidden="true"><PartyPopper size={14} /> {t('wishlist.stamp')}</span>
                  )}
                </Link>
                <button type="button" className="wish-card-remove" onClick={() => toggle(item.countryCode)}
                        aria-label={t('wishlist.remove', { country: t(`countries.${item.countryCode}`) })}>
                  <X size={14} strokeWidth={2.6} />
                </button>
              </li>
            ))}
          </ul>
        </>
      )}
    </section>
  );
};

export default Wishlist;
