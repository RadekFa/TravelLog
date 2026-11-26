import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Plus, Route as RouteIcon } from "lucide-react";
import BottomMenu from "../components/BottomMenu";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { routesApi, type PlannedRoute } from "../services/routesApi";
import { countryFlag } from "../utils/countryAssets";
import { routeDistanceKm } from "../utils/geo";
import "../styles/pagesStyles/RoutesPage.scss";

// přehled plánovaných tras přihlášeného uživatele
const RoutesPage: React.FC = () => {
  const { token } = useAuth();
  const { t, plural, lang } = useLanguage();
  const [routes, setRoutes] = useState<PlannedRoute[] | null>(null);
  const [failed, setFailed] = useState(false);

  useEffect(() => {
    let ignore = false;
    routesApi.list(token)
      .then((data) => { if (!ignore) setRoutes(data); })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token]);

  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(lang, { day: "numeric", month: "short", year: "numeric" });

  return (
    <div className="routes-page">
      <header className="routes-header">
        <div>
          <h1>{t('routes.title')}</h1>
          <p>{t('routes.subtitle')}</p>
        </div>
        <Link to="/routes/new" className="routes-new-button">
          <Plus size={18} /> {t('routes.new_route')}
        </Link>
      </header>

      <main className="routes-content">
        {failed ? (
          <p className="routes-empty error">{t('routes.load_failed')}</p>
        ) : routes === null ? (
          <p className="routes-empty">{t('routes.loading')}</p>
        ) : routes.length === 0 ? (
          <div className="routes-empty-state">
            <RouteIcon size={48} />
            <p>{t('routes.empty')}</p>
          </div>
        ) : (
          <ul className="routes-list">
            {routes.map((route) => {
              const codes = route.stops.map((stop) => stop.country.isoCode);
              return (
                <li key={route.id}>
                  <Link to={`/routes/${route.id}`} className="route-card">
                    <div className="route-card-top">
                      <h2>{route.name}</h2>
                      <span className={`route-status ${route.completedAt ? "completed" : "planned"}`}>
                        {route.completedAt ? t('routes.status_completed') : t('routes.status_planned')}
                      </span>
                    </div>

                    <div className="route-card-flags" aria-label={codes.map((code) => t(`countries.${code}`)).join(", ")}>
                      {codes.map((code, index) => (
                        <React.Fragment key={`${code}-${index}`}>
                          {index > 0 && <ArrowRight size={14} className="route-arrow" />}
                          <img src={countryFlag(code)} alt="" title={t(`countries.${code}`)} />
                        </React.Fragment>
                      ))}
                    </div>

                    <div className="route-card-meta">
                      <span><CalendarDays size={14} />
                        {route.plannedStart && route.plannedEnd
                          ? `${formatDate(route.plannedStart)} – ${formatDate(route.plannedEnd)}`
                          : t('routes.no_dates')}
                      </span>
                      <span>{plural('routes.stops', codes.length)}</span>
                      {codes.length > 1 && <span>{t('routes.distance', { km: routeDistanceKm(codes).toLocaleString(lang) })}</span>}
                    </div>
                  </Link>
                </li>
              );
            })}
          </ul>
        )}
      </main>

      <BottomMenu />
    </div>
  );
};

export default RoutesPage;
