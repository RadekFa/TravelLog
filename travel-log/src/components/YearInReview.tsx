import React, { useMemo } from 'react';
import { CalendarRange, Flag, Hourglass, Plane, Sparkles } from 'lucide-react';
import { useTrips } from '../context/TripContext';
import { startedTrips } from '../utils/tripStatus';
import { useLanguage } from '../context/LanguageContext';
import { countryFlag } from '../utils/countryAssets';
import { tripDays } from '../utils/format';
import '../styles/componentsStyles/YearInReview.scss';

// shrnutí aktuálního roku: cesty, nové státy, dny na cestách a nejdelší cesta
const YearInReview: React.FC = () => {
  const { trips: allTrips } = useTrips();
  const { t, plural, lang } = useLanguage();
  const year = new Date().getFullYear();

  const summary = useMemo(() => {
    // naplánované cesty se do letošního souhrnu započítají, až začnou
    const trips = startedTrips(allTrips);
    const thisYear = trips.filter((trip) => trip.arrivalDate.startsWith(String(year)));
    // stát je v tomto roce nový, pokud ho uživatel dřív nenavštívil
    const visitedBefore = new Set(trips.filter((trip) => trip.arrivalDate < `${year}-01-01`).map((trip) => trip.country.isoCode));
    const newCountries = [...new Set(thisYear.map((trip) => trip.country.isoCode))].filter((code) => !visitedBefore.has(code));
    const days = thisYear.reduce((sum, trip) => sum + tripDays(trip.arrivalDate, trip.departureDate), 0);
    const longest = thisYear.reduce<typeof thisYear[number] | null>((best, trip) =>
      !best || tripDays(trip.arrivalDate, trip.departureDate) > tripDays(best.arrivalDate, best.departureDate) ? trip : best, null);
    return { trips: thisYear.length, newCountries, days, longest };
  }, [allTrips, year]);

  return (
    <section className="card year-review">
      <div className="year-review-header">
        <span className="year-review-icon"><Sparkles size={18} /></span>
        <div>
          <h2>{t('year_review.title', { year })}</h2>
          <p>{summary.trips > 0 ? t('year_review.subtitle') : t('year_review.empty')}</p>
        </div>
      </div>

      <div className="year-review-grid">
        <div><Plane size={16} /><strong>{summary.trips}</strong><span>{t('year_review.trips')}</span></div>
        <div><Flag size={16} /><strong>{summary.newCountries.length}</strong><span>{t('year_review.new_countries')}</span></div>
        <div><CalendarRange size={16} /><strong>{summary.days.toLocaleString(lang)}</strong><span>{t('year_review.days')}</span></div>
        <div>
          <Hourglass size={16} />
          <strong>{summary.longest ? plural('trip_card.days', tripDays(summary.longest.arrivalDate, summary.longest.departureDate)) : '–'}</strong>
          <span>{summary.longest ? t('year_review.longest_in', { country: t(`countries.${summary.longest.country.isoCode}`) }) : t('year_review.longest')}</span>
        </div>
      </div>

      {summary.newCountries.length > 0 && (
        <div className="year-review-flags" aria-label={t('year_review.new_countries')}>
          {summary.newCountries.map((code) => (
            <img key={code} src={countryFlag(code)} alt={t(`countries.${code}`)} title={t(`countries.${code}`)} />
          ))}
        </div>
      )}
    </section>
  );
};

export default YearInReview;
