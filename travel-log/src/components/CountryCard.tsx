import React from "react";
import { Link } from "react-router-dom";
import { Check, MapPin, Users } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { formatCompact } from "../utils/format";
import WishButton from "./WishButton";
import '../styles/componentsStyles/CountryCard.scss';

interface CountryCardProps {
  isoCode: string;
  population?: number | null;
  visited?: boolean;
  // v mřížce se karta roztáhne na šířku sloupce
  fluid?: boolean;
}

// obrázková karta státu: fotka, vlajka, hlavní město, počet obyvatel a značka navštíveného státu
const CountryCard: React.FC<CountryCardProps> = ({ isoCode, population, visited = false, fluid = false }) => {
  const { t, lang } = useLanguage();
  const name = t(`countries.${isoCode}`);

  return (
    <Link to={`/country/${isoCode}`} className={`country-card${fluid ? ' fluid' : ''}${visited ? ' visited' : ''}`}>
      <picture>
        <source srcSet={countryImage(isoCode, 'avif')} type="image/avif" />
        <source srcSet={countryImage(isoCode, 'webp')} type="image/webp" />
        <img src={countryImage(isoCode, 'jpg')} alt="" className="country-image" loading="lazy" />
      </picture>
      <div className="country-card-shade" />

      <div className="country-card-top">
        {visited
          ? <span className="chip chip-glass visited-chip"><Check size={13} strokeWidth={3} /> {t('explore_page.visited')}</span>
          : <WishButton isoCode={isoCode} variant="glass" compact />}
        <img src={countryFlag(isoCode)} alt="" className="flag-icon" />
      </div>

      <div className="country-card-bottom">
        <span className="country-name">{name}</span>
        <div className="country-card-meta">
          <span><MapPin size={13} /> {t(`capitals.${isoCode}`)}</span>
          {population != null && population > 0 && <span><Users size={13} /> {formatCompact(population, lang)}</span>}
        </div>
      </div>
    </Link>
  );
};

export default CountryCard;
