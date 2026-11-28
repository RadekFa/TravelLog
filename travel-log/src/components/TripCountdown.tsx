import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, NotebookPen, Plane, Sparkles } from "lucide-react";
import type { Trip } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { formatDateRange, tripDays } from "../utils/format";
import { countdownTo, daysBetween, todayIso, tripStatus } from "../utils/tripStatus";
import "../styles/componentsStyles/TripCountdown.scss";

// aktuální čas, obnovuje se každou minutu (odpočet běží i na otevřené stránce)
const useNow = () => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 60_000);
    return () => clearInterval(timer);
  }, []);
  return now;
};

// tři „překlápěcí“ dlaždice s dny, hodinami a minutami do odjezdu
export const CountdownTiles: React.FC<{ date: string }> = ({ date }) => {
  const { t } = useLanguage();
  const now = useNow();
  const { days, hours, minutes } = countdownTo(date, now);
  const tiles = [
    { key: 'days', value: days, label: t('planned.unit_days') },
    { key: 'hours', value: hours, label: t('planned.unit_hours') },
    { key: 'minutes', value: minutes, label: t('planned.unit_minutes') },
  ];
  return (
    <div className="countdown-tiles" role="timer" aria-live="off">
      {tiles.map((tile) => (
        <div key={tile.key} className="countdown-tile">
          <strong key={tile.value}>{String(tile.value).padStart(2, '0')}</strong>
          <span>{tile.label}</span>
        </div>
      ))}
    </div>
  );
};

// karta nejbližší cesty na hlavní stránce: odpočet do naplánované cesty, nebo výzva k deníku během cesty
const TripCountdown: React.FC<{ trip: Trip }> = ({ trip }) => {
  const { t, plural, lang } = useLanguage();
  const today = todayIso();
  const status = tripStatus(trip, today);
  const iso = trip.country.isoCode;
  const name = t(`countries.${iso}`);
  const length = tripDays(trip.arrivalDate, trip.departureDate);
  const day = daysBetween(trip.arrivalDate, today) + 1;
  const daysLeft = daysBetween(today, trip.arrivalDate);

  return (
    <section className={`trip-countdown card status-${status} fade-in-up`}>
      <picture>
        <source srcSet={countryImage(iso, 'avif')} type="image/avif" />
        <img src={countryImage(iso, 'webp')} alt="" />
      </picture>
      <div className="trip-countdown-shade" />

      <div className="trip-countdown-body">
        <p className="trip-countdown-eyebrow">
          {status === 'planned' ? <><Plane size={14} /> {t('planned.next_trip')}</> : <><Sparkles size={14} /> {t('planned.ongoing_now')}</>}
          {trip.routeName && <span className="trip-countdown-route">· {t('planned.route_label', { name: trip.routeName })}</span>}
        </p>
        <h2>
          <img src={countryFlag(iso)} alt="" />
          {status === 'planned'
            ? (daysLeft === 1 ? t('planned.tomorrow', { country: name }) : plural('planned.in_days', daysLeft, { country: name }))
            : t('planned.ongoing_title', { country: name, day, total: length })}
        </h2>
        <p className="trip-countdown-dates"><CalendarClock size={15} /> {formatDateRange(trip.arrivalDate, trip.departureDate, lang)} · {plural('trip_card.days', length)}</p>
      </div>

      <div className="trip-countdown-side">
        {status === 'planned' && <CountdownTiles date={trip.arrivalDate} />}
        <Link to={`/trips/${trip.id}`} className="btn btn-primary">
          {status === 'planned' ? t('planned.open_trip') : <><NotebookPen size={16} /> {t('planned.write_today')}</>}
        </Link>
      </div>
    </section>
  );
};

export default TripCountdown;
