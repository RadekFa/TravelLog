import React, { useEffect, useState } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, CalendarDays, Plus, Route as RouteIcon } from "lucide-react";
import PageHeader from "../components/PageHeader";
import SectionTabs from "../components/SectionTabs";
import { EmptyState, ErrorState, LoadingState } from "../components/StateMessage";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { routesApi, type PlannedRoute } from "../services/routesApi";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { routeDistanceKm } from "../utils/geo";
import { formatDateRange } from "../utils/format";
import { daysBetween, plannedTrips, routeStatus, todayIso } from "../utils/tripStatus";
import "../styles/pagesStyles/RoutesPage.scss";

// přehled plánovaných tras přihlášeného uživatele
const RoutesPage: React.FC = () => {
  const { token } = useAuth();
  const { t, plural, lang } = useLanguage();
  const [routes, setRoutes] = useState<PlannedRoute[] | null>(null);
  const [failed, setFailed] = useState(false);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    let ignore = false;
    routesApi.list(token)
      .then((data) => { if (!ignore) setRoutes(data); })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token, attempt]);

  const retry = () => { setFailed(false); setAttempt((n) => n + 1); };


  return (
    <div className="routes-page">
      <div className="page">
      <SectionTabs section="explore" />
      <PageHeader
        title={t('routes.title')}
        subtitle={t('routes.subtitle')}
        actions={
          <Link to="/routes/new" className="btn btn-primary routes-new-button" aria-label={t('routes.new_route')}>
            <Plus size={18} strokeWidth={2.5} /> <span>{t('routes.new_route')}</span>
          </Link>
        }
      />

      <main className="routes-content">
        {failed ? (
          <ErrorState text={t('routes.load_failed')} onRetry={retry} />
        ) : routes === null ? (
          <LoadingState text={t('routes.loading')} />
        ) : routes.length === 0 ? (
          <EmptyState icon={<RouteIcon size={28} />} text={t('routes.empty')}
                      action={<Link to="/routes/new" className="btn btn-primary"><Plus size={18} /> {t('routes.new_route')}</Link>} />
        ) : (
          <ul className="routes-list">
            {routes.map((route) => {
              const codes = route.stops.map((stop) => stop.country.isoCode);
              const status = routeStatus(route.trips ?? []);
              const firstPlanned = plannedTrips(route.trips ?? [])[0];
              const statusLabel = status === 'draft' ? t('routes.status_planned')
                : status === 'scheduled' ? `${t('routes.status_scheduled')} · ${plural('planned.chip_in_days', daysBetween(todayIso(), firstPlanned.arrivalDate))}`
                : status === 'ongoing' ? t('routes.status_ongoing') : t('routes.status_completed');
              return (
                <li key={route.id}>
                  <Link to={`/routes/${route.id}`} className="route-card">
                    {codes[0] && (
                      <div className="route-card-cover">
                        <img src={countryImage(codes[0], 'webp')} alt="" loading="lazy" />
                      </div>
                    )}
                    <div className="route-card-top">
                      <h2>{route.name}</h2>
                      <span className={`route-status ${status === 'travelled' ? 'completed' : status === 'draft' ? 'planned' : 'scheduled'}`}>
                        {statusLabel}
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
                          ? formatDateRange(route.plannedStart, route.plannedEnd, lang)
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
      </div>

    </div>
  );
};

export default RoutesPage;
