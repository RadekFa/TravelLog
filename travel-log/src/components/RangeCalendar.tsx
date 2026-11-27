import React, { useState } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import "../styles/componentsStyles/RangeCalendar.scss";

export interface DateRange {
  start: Date | null;
  end: Date | null;
}

interface Props {
  value: DateRange;
  onChange: (range: DateRange) => void;
  // počet měsíců vedle sebe (na úzkém displeji se zobrazí jen první)
  months?: 1 | 2;
}

const sameDay = (a: Date | null, b: Date) => !!a && a.toDateString() === b.toDateString();

// kalendář pro výběr rozsahu dat: první klik začátek, druhý konec
const RangeCalendar: React.FC<Props> = ({ value, onChange, months = 1 }) => {
  const { t, lang } = useLanguage();
  const today = new Date();
  // první zobrazený měsíc: měsíc začátku výběru, jinak aktuální
  const [anchor, setAnchor] = useState(() => {
    const base = value.start ?? today;
    return new Date(base.getFullYear(), base.getMonth() - (value.start ? 0 : months - 1), 1);
  });
  const [hovered, setHovered] = useState<Date | null>(null);

  const weekdays = Array.from({ length: 7 }, (_, i) =>
    new Date(2024, 0, 1 + i).toLocaleDateString(lang, { weekday: "narrow" }));

  const handleDayClick = (day: Date) => {
    const { start, end } = value;
    if (!start || end) {
      onChange({ start: day, end: null });
    } else if (day < start) {
      onChange({ start: day, end: start });
    } else {
      onChange({ start, end: day });
    }
  };

  // při výběru konce se rozsah předběžně zvýrazní podle polohy myši
  const previewEnd = value.start && !value.end ? hovered : value.end;
  const rangeStart = previewEnd && value.start && previewEnd < value.start ? previewEnd : value.start;
  const rangeEnd = previewEnd && value.start && previewEnd < value.start ? value.start : previewEnd;

  const renderMonth = (offset: number) => {
    const first = new Date(anchor.getFullYear(), anchor.getMonth() + offset, 1);
    const daysInMonth = new Date(first.getFullYear(), first.getMonth() + 1, 0).getDate();
    const leading = (first.getDay() + 6) % 7; // týden začíná pondělím

    return (
      <div className="range-month" key={offset}>
        <div className="range-month-header">
          {offset === 0
            ? <button type="button" className="range-nav" onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() - 1, 1))}
                      aria-label={t('calendar.previous')}><ChevronLeft size={18} /></button>
            : <span className="range-nav-spacer" />}
          <span className="range-month-title">{first.toLocaleDateString(lang, { month: "long", year: "numeric" })}</span>
          {/* u dvou měsíců má šipku vpřed i první měsíc – zobrazí se, když je druhý na úzkém displeji skrytý */}
          <button type="button" className={`range-nav${offset < months - 1 ? ' next-inline' : ''}`}
                  onClick={() => setAnchor(new Date(anchor.getFullYear(), anchor.getMonth() + 1, 1))}
                  aria-label={t('calendar.next')}><ChevronRight size={18} /></button>
        </div>

        <div className="range-grid" onMouseLeave={() => setHovered(null)}>
          {weekdays.map((name, i) => <span key={i} className="range-weekday">{name}</span>)}
          {Array.from({ length: leading }, (_, i) => <span key={`empty-${i}`} />)}
          {Array.from({ length: daysInMonth }, (_, i) => {
            const day = new Date(first.getFullYear(), first.getMonth(), i + 1);
            const isStart = sameDay(rangeStart, day);
            const isEnd = sameDay(rangeEnd, day);
            const inRange = !!rangeStart && !!rangeEnd && day > rangeStart && day < rangeEnd;
            const classes = ["range-day",
              inRange && "in-range", isStart && "start", isEnd && "end",
              isStart && isEnd && "single", sameDay(today, day) && "today"].filter(Boolean).join(" ");
            return (
              <button key={i} type="button" className={classes} onClick={() => handleDayClick(day)}
                      onMouseEnter={() => setHovered(day)} aria-pressed={isStart || isEnd || inRange}
                      aria-label={day.toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" })}>
                <span>{i + 1}</span>
              </button>
            );
          })}
        </div>
      </div>
    );
  };

  return (
    <div className={`range-calendar months-${months}`}>
      {Array.from({ length: months }, (_, i) => renderMonth(i))}
    </div>
  );
};

export default RangeCalendar;
