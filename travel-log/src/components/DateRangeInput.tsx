import React, { useState, useRef, useEffect } from "react";
import { CalendarDays } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import RangeCalendar, { type DateRange } from "./RangeCalendar";
import "../styles/componentsStyles/DateRangeInput.scss";

type Props = {
  value: DateRange;
  onChange: (range: DateRange) => void;
};

// pole s rozsahem dat, kalendář se otevře ve vyskakovacím panelu
const DateRangeInput: React.FC<Props> = ({ value, onChange }) => {
  const [open, setOpen] = useState(false);
  const wrapperRef = useRef<HTMLDivElement>(null);
  const { t, lang } = useLanguage();

  const format = (date: Date) => date.toLocaleDateString(lang, { month: "long", day: "numeric", year: "numeric" });

  useEffect(() => {
    const handleClickOutside = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", handleClickOutside);
    return () => document.removeEventListener("mousedown", handleClickOutside);
  }, []);

  const handleChange = (range: DateRange) => {
    onChange(range);
    if (range.start && range.end) setOpen(false);
  };

  return (
    <div className="date-range-wrapper" ref={wrapperRef}>
      <button type="button" className="date-range-input input" onClick={() => setOpen((prev) => !prev)} aria-expanded={open}>
        <CalendarDays size={18} />
        <span className={value.start && value.end ? '' : 'placeholder'}>
          {value.start && value.end ? `${format(value.start)} – ${format(value.end)}` : t('main_page.select_range')}
        </span>
      </button>

      {open && (
        <div className="calendar-popup">
          <RangeCalendar value={value} onChange={handleChange} months={2} />
        </div>
      )}
    </div>
  );
};

export default DateRangeInput;
