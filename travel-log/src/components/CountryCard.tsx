import React from "react";
import { useNavigate } from "react-router-dom";
import { useLanguage } from "../context/LanguageContext"; // IMPORT
import { countryFlag, countryImage } from "../utils/countryAssets";
import '../styles/componentsStyles/CountryCard.scss';

interface CountryCardProps {
  isoCode: string;
}

const CountryCard: React.FC<CountryCardProps> = ({ isoCode }) => {
  const navigate = useNavigate();
  const { t } = useLanguage(); // HOOK PRO PŘEKLAD
  const name = t(`countries.${isoCode}`);

  return (
    <div className="country-card" onClick={() => navigate(`/country/${isoCode}`)}>
      <picture className="country-image-container">
        <source srcSet={countryImage(isoCode, 'avif')} type="image/avif" />
        <source srcSet={countryImage(isoCode, 'webp')} type="image/webp" />
        {/* Přeložený alt text pro přístupnost */}
        <img src={countryImage(isoCode, 'jpg')} alt={name} className="country-image" loading="lazy" />
      </picture>

      <img src={countryFlag(isoCode)} alt={`${name} flag`} className="flag-icon" />

      {/* PŘELOŽENÝ NÁZEV ZEMĚ */}
      <span className="country-name">{name}</span>
    </div>
  );
};

export default CountryCard;