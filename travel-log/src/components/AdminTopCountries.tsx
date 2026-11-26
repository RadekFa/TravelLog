import React from "react";
import { useLanguage } from "../context/LanguageContext";
import type { AdminOverview } from "../services/adminApi";
import { countryFlag } from "../utils/countryAssets";
import "../styles/componentsStyles/AdminPanels.scss";

// nejnavštěvovanější státy podle počtu cest, s pruhem poměrným k nejčastějšímu státu
const AdminTopCountries: React.FC<{ countries: AdminOverview['topCountries'] }> = ({ countries }) => {
  const { t, plural } = useLanguage();
  const max = Math.max(1, ...countries.map((c) => c.trips));

  return (
    <div className="admin-panel">
      <h3>{t('admin.top_countries_title')}</h3>
      {countries.length === 0 ? (
        <p className="admin-panel-empty">{t('admin.top_countries_empty')}</p>
      ) : (
        <ol className="admin-top-countries">
          {countries.map((country) => (
            <li key={country.isoCode}>
              <img src={countryFlag(country.isoCode)} alt="" />
              <div className="top-country-body">
                <div className="top-country-row">
                  <strong>{t(`countries.${country.isoCode}`)}</strong>
                  <span>{plural('admin.top_trips', country.trips)} · {plural('admin.top_travelers', country.travelers)}</span>
                </div>
                <div className="top-country-bar"><span style={{ width: `${(country.trips / max) * 100}%` }} /></div>
              </div>
            </li>
          ))}
        </ol>
      )}
    </div>
  );
};

export default AdminTopCountries;
