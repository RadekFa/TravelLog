import React, { useMemo, useState } from 'react';
import { CalendarRange, Flag, Hourglass, Plane, Sparkles } from 'lucide-react';
import { useTrips } from '../context/TripContext';
import { startedTrips } from '../utils/tripStatus';
import { calendarYears } from '../utils/travelCalendar';
import { useLanguage } from '../context/LanguageContext';
import { countryFlag } from '../utils/countryAssets';
import { tripDays } from '../utils/format';
import '../styles/componentsStyles/YearInReview.scss';

const MAX_YEARS = 6;

// cestování za vybraný rok: cesty, nové státy, dny na cestách a nejdelší cesta; rok se vybírá jako v kalendáři
const YearInReview: React.FC = () => {
  const { trips: allTrips } = useTrips();
  const { t, plural, lang } = useLanguage();
  // naplánované cesty se do souhrnu započítají, až začnou
  const trips = useMemo(() => startedTrips(allTrips), [allTrips]);
  const years = useMemo(() => calendarYears(allTrips).slice(0, MAX_YEARS), [allTrips]);
  const currentYear = years[0];
  // výchozí je nejnovější rok, ve kterém nějaká cesta začala (na začátku roku tak karta není prázdná)
  const defaultYear = years.find((y) => trips.some((trip) => trip.arrivalDate.startsWith(String(y)))) ?? currentYear;
  const [picked, setPicked] = useState<number | null>(null);
  const year = picked !== null && years.includes(picked) ? picked : defaultYear;
  const isCurrent = year === currentYear;

  const summary = useMemo(() => {
    const inYear = trips.filter((trip) => trip.arrivalDate.startsWith(String(year)));
    // stát je v tomto roce nový, pokud ho uživatel dřív nenavštívil
    const visitedBefore = new Set(trips.filter((trip) => trip.arrivalDate < `${year}-01-01`).map((trip) => trip.country.isoCode));
    const newCountries = [...new Set(inYear.map((trip) => trip.country.isoCode))].filter((code) => !visitedBefore.has(code));
    const days = inYear.reduce((sum, trip) => sum + tripDays(trip.arrivalDate, trip.departureDate), 0);
    const longest = inYear.reduce<typeof inYear[number] | null>((best, trip) =>
      !best || tripDays(trip.arrivalDate, trip.departureDate) > tripDays(best.arrivalDate, best.departureDate) ? trip : best, null);
    return { trips: inYear.length, newCountries, days, longest };
  }, [trips, year]);

  const subtitle = summary.trips > 0
    ? t(isCurrent ? 'year_review.subtitle' : 'year_review.subtitle_past', { year })
    : t(isCurrent ? 'year_review.empty' : 'year_review.empty_past', { year });

  return (
    <section className="card year-review">
      <div className="year-review-header">
        <span className="year-review-icon"><Sparkles size={18} /></span>
        <div className="year-review-heading">
          <h2>{t('year_review.title', { year })}</h2>
          <p>{subtitle}</p>
        </div>
        {years.length > 1 && (
          <div className="segmented year-review-years" role="tablist" aria-label={t('travel_calendar.year')}>
            {years.map((y) => (
              <button key={y} type="button" role="tab" aria-selected={y === year} className={y === year ? 'active' : ''}
                      onClick={() => setPicked(y)}>{y}</button>
            ))}
          </div>
        )}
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
