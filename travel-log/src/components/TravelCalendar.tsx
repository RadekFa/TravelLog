import React, { useMemo, useState } from "react";
import { CalendarRange, Flame, Flag, Plane } from "lucide-react";
import { useTrips } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { buildCalendar, calendarYears, type CalendarDay } from "../utils/travelCalendar";
import { fromIsoDate } from "../utils/date";
import "../styles/componentsStyles/TravelCalendar.scss";

type Hover = { day: CalendarDay; x: number; y: number } | null;

// kalendář cestování: mřížka dní roku (týdny ve sloupcích) a dny na cestě po měsících
const TravelCalendar: React.FC = () => {
  const { trips } = useTrips();
  const { t, plural, lang } = useLanguage();
  const years = useMemo(() => calendarYears(trips), [trips]);
  const [year, setYear] = useState(years[0]);
  const [hover, setHover] = useState<Hover>(null);
  const calendar = useMemo(() => buildCalendar(trips, year), [trips, year]);

  const monthNames = useMemo(() => Array.from({ length: 12 }, (_, m) =>
    new Date(2024, m, 1).toLocaleDateString(lang, { month: 'short' }).replace('.', '')), [lang]);
  const weekdayNames = useMemo(() => [0, 2, 4].map((d) =>
    new Date(2024, 0, 1 + d).toLocaleDateString(lang, { weekday: 'short' })), [lang]);
  const daysInYear = (year % 4 === 0 && year % 100 !== 0) || year % 400 === 0 ? 366 : 365;
  const maxMonth = Math.max(...calendar.months, 1);

  // popisek měsíce nad sloupcem týdne, ve kterém měsíc začíná
  const monthLabels = calendar.weeks.map((week, index) => {
    const firstOfMonth = week.find((d) => d && d.date.endsWith('-01'));
    return firstOfMonth ? { index, month: Number(firstOfMonth.date.slice(5, 7)) - 1 } : null;
  }).filter(Boolean) as { index: number; month: number }[];

  const describe = (day: CalendarDay) => {
    const date = fromIsoDate(day.date)!.toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'long' });
    return day.countries.length > 0 ? `${date}: ${day.countries.map((c) => t(`countries.${c}`)).join(', ')}` : `${date}: ${t('travel_calendar.home')}`;
  };

  const onHover = (e: React.MouseEvent<HTMLDivElement>) => {
    const cell = (e.target as HTMLElement).closest<HTMLElement>('[data-date]');
    if (!cell) { setHover(null); return; }
    const week = calendar.weeks[Number(cell.dataset.week)];
    const day = week?.[Number(cell.dataset.day)];
    if (!day) { setHover(null); return; }
    const box = e.currentTarget.getBoundingClientRect();
    const rect = cell.getBoundingClientRect();
    setHover({ day, x: rect.left - box.left + rect.width / 2 + e.currentTarget.scrollLeft, y: rect.top - box.top });
  };

  const stats = [
    { icon: Plane, value: plural('travel_calendar.days', calendar.travelDays) },
    { icon: CalendarRange, value: t('travel_calendar.share', { percent: Math.round((calendar.travelDays / daysInYear) * 100) }) },
    { icon: Flame, value: plural('travel_calendar.streak', calendar.longestStreak) },
    { icon: Flag, value: plural('gamification.countries', calendar.countries) },
  ];

  return (
    <section className="card travel-calendar fade-in-up">
      <header className="travel-calendar-header">
        <h2>{t('travel_calendar.title')}</h2>
        {years.length > 1 && (
          <div className="segmented" role="tablist" aria-label={t('travel_calendar.year')}>
            {years.slice(0, 6).map((y) => (
              <button key={y} type="button" role="tab" aria-selected={y === year} className={y === year ? 'active' : ''} onClick={() => setYear(y)}>{y}</button>
            ))}
          </div>
        )}
      </header>

      <ul className="travel-calendar-stats">
        {stats.map(({ icon: Icon, value }) => <li key={value}><Icon size={15} /> {value}</li>)}
      </ul>

      <div className="travel-calendar-scroll" tabIndex={0} role="region" aria-label={t('travel_calendar.title')}
           onMouseMove={onHover} onMouseLeave={() => setHover(null)}>
        <div className="travel-calendar-months" style={{ gridTemplateColumns: `repeat(${calendar.weeks.length}, var(--cell))` }} aria-hidden="true">
          {monthLabels.map(({ index, month }) => (
            <span key={month} style={{ gridColumn: index + 1 }}>{monthNames[month]}</span>
          ))}
        </div>
        <div className="travel-calendar-body">
          <div className="travel-calendar-weekdays" aria-hidden="true">
            {weekdayNames.map((name, i) => <span key={name} style={{ gridRow: i * 2 + 1 }}>{name}</span>)}
          </div>
          <div className="travel-calendar-grid" role="img"
               aria-label={t('travel_calendar.summary', { year, days: calendar.travelDays, countries: calendar.countries })}>
            {calendar.weeks.map((week, w) => (
              <div key={w} className="travel-calendar-week">
                {week.map((day, d) => day
                  ? <span key={day.date} data-date={day.date} data-week={w} data-day={d}
                          className={`cal-day level-${day.level}${day.future ? ' future' : ''}`} />
                  : <span key={`empty-${d}`} className="cal-day empty" />)}
              </div>
            ))}
          </div>
        </div>
        {hover && (
          <span className="travel-calendar-tooltip" role="tooltip" style={{ left: hover.x, top: hover.y }}>{describe(hover.day)}</span>
        )}
      </div>

      <div className="travel-calendar-legend">
        <span><i className="cal-day level-0" /> {t('travel_calendar.home')}</span>
        <span><i className="cal-day level-1" /> {t('travel_calendar.travelling')}</span>
        <span><i className="cal-day level-2" /> {t('travel_calendar.with_entry')}</span>
      </div>

      {/* dny na cestě po měsících: sloupce v jednom odstínu, hodnota nad sloupcem */}
      <ol className="travel-calendar-monthbars" aria-label={t('travel_calendar.by_month')}>
        {calendar.months.map((count, m) => (
          <li key={m} aria-label={`${monthNames[m]}: ${plural('travel_calendar.days', count)}`}>
            <span className="monthbar-value">{count > 0 ? count : ''}</span>
            <span className="monthbar-track"><span className="monthbar-fill" style={{ height: `${(count / maxMonth) * 100}%` }} /></span>
            <span className="monthbar-label">{monthNames[m]}</span>
          </li>
        ))}
      </ol>
    </section>
  );
};

export default TravelCalendar;
