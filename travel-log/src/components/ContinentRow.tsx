import React from "react";
import CountryCard from "./CountryCard";
import ScrollRow from "./ScrollRow";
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
  const visited = countries.filter((c) => visitedCodes.has(c.isoCode)).length;

  return (
    <section className="continent-section">
      <div className="section-title">
        <h2>{t(`continents.${continent}`)}</h2>
        <span className="continent-progress">{t('explore_page.visited_of', { visited, total: total ?? countries.length })}</span>
      </div>

      <ScrollRow className="country-row" itemCount={countries.length}>
        {countries.map((country) => (
          <CountryCard key={country.isoCode} isoCode={country.isoCode} population={country.population}
                       visited={visitedCodes.has(country.isoCode)} />
        ))}
      </ScrollRow>
    </section>
  );
};

export default ContinentRow;
