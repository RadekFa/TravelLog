import React, { useMemo } from "react";
import { Link } from "react-router-dom";
import { ChevronRight, Sparkles } from "lucide-react";
import { useTrips } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { startedTrips } from "../utils/tripStatus";
import { recapYearToOffer } from "../utils/recap";
import { countryFlag } from "../utils/countryAssets";
import "../styles/componentsStyles/RecapBanner.scss";

// v prosinci a lednu nabídne na hlavní stránce Rok v cestování (jen když v tom roce nějaká cesta byla)
const RecapBanner: React.FC<{ today?: Date }> = ({ today }) => {
  const { trips } = useTrips();
  const { t, plural } = useLanguage();
  const year = recapYearToOffer(today ?? new Date());
  const countries = useMemo(() => {
    if (year === null) return [];
    const codes = startedTrips(trips)
      .filter((trip) => trip.arrivalDate.slice(0, 4) <= String(year) && trip.departureDate.slice(0, 4) >= String(year))
      .sort((a, b) => a.arrivalDate.localeCompare(b.arrivalDate))
      .map((trip) => trip.country.isoCode);
    return [...new Set(codes)];
  }, [trips, year]);

  if (year === null || countries.length === 0) return null;
  return (
    <Link to={`/recap/${year}`} className="recap-banner fade-in-up">
      <span className="recap-banner-icon"><Sparkles size={22} aria-hidden /></span>
      <span className="recap-banner-text">
        <small>{t("recap.banner_kicker")}</small>
        <strong>{t("recap.banner_title", { year })}</strong>
        <span>{plural("recap.banner_text", countries.length)}</span>
      </span>
      <span className="recap-banner-flags" aria-hidden>
        {countries.slice(0, 5).map((iso) => <img key={iso} src={countryFlag(iso)} alt="" />)}
      </span>
      <ChevronRight className="recap-banner-arrow" size={22} aria-hidden />
    </Link>
  );
};

export default RecapBanner;
