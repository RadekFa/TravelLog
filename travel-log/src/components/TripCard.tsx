import React from 'react';
import { Link } from 'react-router-dom';
import { Camera, CalendarDays } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { countryFlag, countryImage } from '../utils/countryAssets';
import { formatDateRange, tripDays } from '../utils/format';
import { transportIcons } from '../data/transport';
import type { TransportMode } from '../context/TripContext';
import '../styles/componentsStyles/TripCard.scss';

interface TripCardProps {
  to: string;
  isoCode: string;
  arrivalDate: string;
  departureDate: string;
  photoCount?: number;
  // první fotka z cesty má přednost před ilustračním obrázkem státu
  coverUrl?: string | null;
  transportMode?: TransportMode | null;
  size?: 'large' | 'compact';
}

// velká obrázková karta cesty: fotka nebo obrázek státu, vlajka, název a termín
const TripCard: React.FC<TripCardProps> = ({ to, isoCode, arrivalDate, departureDate, photoCount = 0, coverUrl, transportMode, size = 'large' }) => {
  const { t, lang, plural } = useLanguage();
  const name = t(`countries.${isoCode}`);
  const days = tripDays(arrivalDate, departureDate);
  const TransportIcon = transportMode ? transportIcons[transportMode] : null;

  return (
    <Link to={to} className={`trip-card trip-card-${size}`} aria-label={name}>
      {coverUrl
        ? <img className="trip-card-image" src={coverUrl} alt="" loading="lazy" />
        : (
          <picture>
            <source srcSet={countryImage(isoCode, 'avif')} type="image/avif" />
            <img className="trip-card-image" src={countryImage(isoCode, 'webp')} alt="" loading="lazy" />
          </picture>
        )}
      <div className="trip-card-shade" />

      <div className="trip-card-top">
        <span className="trip-card-chips">
          <span className="chip chip-glass">
            <CalendarDays size={13} /> {plural('trip_card.days', days)}
          </span>
          {TransportIcon && <span className="chip chip-glass" title={t(`transport.${transportMode}`)}><TransportIcon size={13} /></span>}
        </span>
        {photoCount > 0 && (
          <span className="chip chip-glass"><Camera size={13} /> {photoCount}</span>
        )}
      </div>

      <div className="trip-card-bottom">
        <img className="trip-card-flag" src={countryFlag(isoCode)} alt="" />
        <div>
          <h3>{name}</h3>
          <p>{formatDateRange(arrivalDate, departureDate, lang)}</p>
        </div>
      </div>
    </Link>
  );
};

export default TripCard;
