import React, { useRef, useState, useEffect, useCallback } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import CountryCard from "./CountryCard";
import "../styles/componentsStyles/ContinentRow.scss";
import { useLanguage } from "../context/LanguageContext";

export interface ExploreCountry {
  isoCode: string;
  continent: string;
  population?: number | null;
}

interface ContinentRowProps {
  continent: string;
  countries: ExploreCountry[];
  visitedCodes: Set<string>;
  // počet všech států kontinentu (řada může být zúžená vyhledáváním)
  total?: number;
}

// vodorovně posuvná řada karet jednoho kontinentu se šipkami pro myš
const ContinentRow: React.FC<ContinentRowProps> = ({ continent, countries, visitedCodes, total }) => {
  const { t } = useLanguage();
  const rowRef = useRef<HTMLDivElement>(null);
  const [canScroll, setCanScroll] = useState({ left: false, right: false });

  const checkScroll = useCallback(() => {
    const row = rowRef.current;
    if (!row) return;
    const max = row.scrollWidth - row.clientWidth;
    setCanScroll({ left: row.scrollLeft > 2, right: row.scrollLeft < max - 2 });
  }, []);

  useEffect(() => {
    const row = rowRef.current;
    if (!row) return;
    requestAnimationFrame(checkScroll);
    const observer = new ResizeObserver(checkScroll);
    observer.observe(row);
    row.addEventListener("scroll", checkScroll, { passive: true });
    return () => {
      row.removeEventListener("scroll", checkScroll);
      observer.disconnect();
    };
  }, [checkScroll, countries.length]);

  const scrollBy = (direction: 1 | -1) => {
    const row = rowRef.current;
    if (row) row.scrollBy({ left: direction * row.clientWidth * 0.8, behavior: "smooth" });
  };

  const visited = countries.filter((c) => visitedCodes.has(c.isoCode)).length;

  return (
    <section className="continent-section">
      <div className="section-title">
        <h2>{t(`continents.${continent}`)}</h2>
        <span className="continent-progress">{t('explore_page.visited_of', { visited, total: total ?? countries.length })}</span>
      </div>

      <div className="scroll-container">
        <button type="button" className={`scroll-btn left${canScroll.left ? ' visible' : ''}`} onClick={() => scrollBy(-1)}
                aria-label={t('explore_page.scroll_left')} tabIndex={canScroll.left ? 0 : -1}>
          <ChevronLeft size={22} />
        </button>

        <div ref={rowRef} className="country-row">
          {countries.map((country) => (
            <CountryCard key={country.isoCode} isoCode={country.isoCode} population={country.population}
                         visited={visitedCodes.has(country.isoCode)} />
          ))}
        </div>

        <button type="button" className={`scroll-btn right${canScroll.right ? ' visible' : ''}`} onClick={() => scrollBy(1)}
                aria-label={t('explore_page.scroll_right')} tabIndex={canScroll.right ? 0 : -1}>
          <ChevronRight size={22} />
        </button>
      </div>
    </section>
  );
};

export default ContinentRow;
