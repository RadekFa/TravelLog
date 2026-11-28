import React from "react";
import { CloudSun, Plane } from "lucide-react";
import type { Trip } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { capitalLocations } from "../data/capitalLocations";
import { daysBetween, todayIso } from "../utils/tripStatus";
import { CountdownTiles } from "./TripCountdown";
import WeatherCard from "./WeatherCard";
import "../styles/componentsStyles/TripCountdown.scss";

// předpověď Open-Meteo sahá 7 dní dopředu (WeatherCard), dřív ji nemá smysl ukazovat
const FORECAST_DAYS = 7;

// detail naplánované cesty: odpočet do odjezdu a počasí v hlavním městě, jakmile je předpověď k dispozici
const TripPlanCard: React.FC<{ trip: Trip }> = ({ trip }) => {
  const { t, plural } = useLanguage();
  const iso = trip.country.isoCode;
  const daysLeft = daysBetween(todayIso(), trip.arrivalDate);
  const location = capitalLocations[iso];

  return (
    <section className="card trip-plan-card fade-in-up">
      <div className="trip-plan-header">
        <div>
          <h2><Plane size={20} /> {t('planned.countdown_title')}</h2>
          <p>{daysLeft === 1 ? t('planned.tomorrow', { country: t(`countries.${iso}`) }) : plural('planned.in_days', daysLeft, { country: t(`countries.${iso}`) })}</p>
        </div>
        <CountdownTiles date={trip.arrivalDate} />
      </div>

      {location && daysLeft <= FORECAST_DAYS ? (
        <div className="trip-plan-weather">
          <WeatherCard lat={location.lat} lon={location.lon} place={t(`capitals.${iso}`)} />
        </div>
      ) : (
        <p className="trip-plan-hint"><CloudSun size={18} /> {plural('planned.forecast_later', Math.max(daysLeft - FORECAST_DAYS, 1))}</p>
      )}
      <p className="trip-plan-hint"><Plane size={18} /> {t('planned.diary_later')}</p>
    </section>
  );
};

export default TripPlanCard;
