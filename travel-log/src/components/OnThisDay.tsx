import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { History, MapPin, Quote } from "lucide-react";
import { useTrips } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { findMemory } from "../utils/memories";
import { fromIsoDate } from "../utils/date";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { tripDays } from "../utils/format";
import { API_URL } from "../config/api";
import "../styles/componentsStyles/OnThisDay.scss";

// vzpomínka na hlavní stránce: cesta, která probíhala tento den (týden) před lety
const OnThisDay: React.FC = () => {
  const { trips } = useTrips();
  const { t, plural, lang } = useLanguage();
  const memory = useMemo(() => findMemory(trips), [trips]);
  if (!memory) return null;

  const { trip, entry, photo } = memory;
  const iso = trip.country.isoCode;
  const country = t(`countries.${iso}`);
  const date = fromIsoDate(memory.date)!.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
  const text = entry?.text ?? entry?.title ?? trip.note;

  return (
    <section className="on-this-day card fade-in-up">
      <div className="on-this-day-photo">
        {photo
          ? <img src={`${API_URL}${photo.url}`} alt={photo.caption ?? ""} />
          : (
            <picture>
              <source srcSet={countryImage(iso, 'avif')} type="image/avif" />
              <img src={countryImage(iso, 'webp')} alt="" />
            </picture>
          )}
        <span className="on-this-day-badge"><History size={14} /> {plural(memory.exact ? 'memories.years_ago' : 'memories.week_years_ago', memory.yearsAgo)}</span>
      </div>

      <div className="on-this-day-body">
        <p className="on-this-day-date">{date}</p>
        <h2><img src={countryFlag(iso)} alt="" /> {t('memories.title', { country })}</h2>
        <p className="on-this-day-meta">
          <span>{t('trip_diary.day', { day: memory.dayNumber })} / {plural('trip_card.days', tripDays(trip.arrivalDate, trip.departureDate))}</span>
          {entry?.placeName && <span><MapPin size={13} /> {entry.placeName}</span>}
        </p>
        {text && (
          <blockquote>
            <Quote size={16} aria-hidden="true" />
            <span>{text.length > 220 ? `${text.slice(0, 220).trimEnd()}…` : text}</span>
          </blockquote>
        )}
        <Link to={`/trips/${trip.id}`} className="btn btn-secondary btn-sm">{t('memories.open')}</Link>
      </div>
    </section>
  );
};

export default OnThisDay;
