import React, { useMemo, useRef, useState, useEffect } from "react";
import { Plus } from "lucide-react";
import { useLanguage } from "../context/LanguageContext";
import { translationsData } from "../data/translations";
import { countryFlag } from "../utils/countryAssets";
import "../styles/componentsStyles/CountryPicker.scss";

// všechny státy aplikace (klíče překladů odpovídají ISO kódům v DB)
const ALL_COUNTRY_CODES = Object.keys(translationsData.en.countries);

// porovnání bez diakritiky a velikosti písmen ("cesko" najde "Česko")
const normalize = (text: string) => text.normalize("NFD").replace(/\p{Diacritic}/gu, "").toLowerCase();

interface Props {
  onSelect: (countryCode: string) => void;
  placeholder: string;
}

// vyhledávací pole se seznamem států; výběrem se stát předá a pole se vyprázdní
const CountryPicker: React.FC<Props> = ({ onSelect, placeholder }) => {
  const { t, lang } = useLanguage();
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [highlighted, setHighlighted] = useState(0);
  const wrapperRef = useRef<HTMLDivElement>(null);

  const countries = useMemo(
    () => ALL_COUNTRY_CODES
      .map((code) => ({ code, name: t(`countries.${code}`) }))
      .sort((a, b) => a.name.localeCompare(b.name, lang)),
    [t, lang]
  );
  const matches = countries.filter((c) => normalize(c.name).includes(normalize(query))).slice(0, 8);

  useEffect(() => {
    const close = (e: MouseEvent) => {
      if (wrapperRef.current && !wrapperRef.current.contains(e.target as Node)) setOpen(false);
    };
    document.addEventListener("mousedown", close);
    return () => document.removeEventListener("mousedown", close);
  }, []);

  const select = (code: string) => {
    onSelect(code);
    setQuery("");
    setHighlighted(0);
    setOpen(false);
  };

  const handleKey = (e: React.KeyboardEvent) => {
    if (e.key === "ArrowDown") { e.preventDefault(); setOpen(true); setHighlighted((i) => Math.min(i + 1, matches.length - 1)); }
    if (e.key === "ArrowUp") { e.preventDefault(); setHighlighted((i) => Math.max(i - 1, 0)); }
    if (e.key === "Enter" && open && matches[highlighted]) { e.preventDefault(); select(matches[highlighted].code); }
    if (e.key === "Escape") setOpen(false);
  };

  return (
    <div className="country-picker" ref={wrapperRef}>
      <Plus size={18} className="country-picker-icon" />
      <input
        type="text"
        value={query}
        placeholder={placeholder}
        aria-label={placeholder}
        onChange={(e) => { setQuery(e.target.value); setOpen(true); setHighlighted(0); }}
        onFocus={() => setOpen(true)}
        onKeyDown={handleKey}
      />
      {open && query.trim() !== "" && matches.length > 0 && (
        <ul className="country-picker-list" role="listbox">
          {matches.map((country, index) => (
            <li
              key={country.code}
              role="option"
              aria-selected={index === highlighted}
              className={index === highlighted ? "highlighted" : ""}
              onMouseDown={(e) => { e.preventDefault(); select(country.code); }}
              onMouseEnter={() => setHighlighted(index)}
            >
              <img src={countryFlag(country.code)} alt="" />
              {country.name}
            </li>
          ))}
        </ul>
      )}
    </div>
  );
};

export default CountryPicker;
