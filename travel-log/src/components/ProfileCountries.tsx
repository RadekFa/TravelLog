import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Camera, NotebookPen, Pencil, Plane, Search, SearchX, Trash2 } from "lucide-react";
import { formatDateRange, tripDays } from "../utils/format";
import { useTrips, type Trip } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { useAlertToast } from "../context/AlertToastContext";
import { transportIcons } from "../data/transport";
import { diaryProgress } from "../utils/diary";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { daysBetween, plannedTrips, startedTrips, todayIso, tripStatus } from "../utils/tripStatus";
import { coverPhoto } from "../utils/media";
import { EMPTY_TRIP_FILTER, filterTrips, isFiltered, tripYears, type TripFilter, type TripSort } from "../utils/tripFilters";
import { API_URL } from "../config/api";
import AddTripModal from "./AddTripModal";
import ConfirmPopover from "./ConfirmPopover";
import "../styles/componentsStyles/ProfileCountries.scss";

const VISIBLE_LIMIT = 8;
// filtry se ukážou až u delšího seznamu cest
const FILTER_FROM = 5;
const CONTINENT_ORDER = ['EU', 'AS', 'AF', 'NA', 'SA', 'OC'];
const SORTS: TripSort[] = ['newest', 'oldest', 'longest', 'photos'];

// cesty na profilu jako fotokarty: nadcházející cesty s odpočtem a proběhlé cesty
// s vlastní úvodní fotkou (jinak obrázkem státu), termínem, délkou, fotkami a deníkem
const ProfileCountries = () => {
  const { trips, deleteTrip } = useTrips();
  const { showAlert } = useAlertToast();
  const { t, lang, plural } = useLanguage();
  const [isExpanded, setIsExpanded] = useState(false);
  const [editingTripId, setEditingTripId] = useState<number | null>(null);
  const [filter, setFilter] = useState<TripFilter>(EMPTY_TRIP_FILTER);
  const update = (change: Partial<TripFilter>) => setFilter((current) => ({ ...current, ...change }));

  const today = todayIso();
  // naplánované cesty od nejbližší v samostatné sekci, proběhlé podle zvoleného řazení (výchozí od nejnovější)
  const upcoming = plannedTrips(trips, today);
  const pastTrips = startedTrips(trips, today);
  const sortedTrips = filterTrips(pastTrips, filter, (iso) => [t(`countries.${iso}`), t(`capitals.${iso}`)]);
  const filtered = isFiltered(filter);
  // při hledání se ukážou všechny nalezené cesty
  const displayedTrips = isExpanded || filtered ? sortedTrips : sortedTrips.slice(0, VISIBLE_LIMIT);
  const years = tripYears(pastTrips);
  const continents = CONTINENT_ORDER.filter((code) => pastTrips.some((trip) => trip.country.continent === code));

  const handleDelete = async (id: number) => {
    try {
      await deleteTrip(id);
    } catch {
      showAlert(t('common.action_failed'), 'error');
    }
  };

  const renderCard = (trip: Trip, index: number) => {
    const iso = trip.country.isoCode;
    const name = t(`countries.${iso}`);
    const diary = diaryProgress(trip);
    const status = tripStatus(trip, today);
    const TransportIcon = trip.transportMode ? transportIcons[trip.transportMode] : null;
    return (
      <li key={trip.id} className={`trip-photo-card status-${status}`} style={{ animationDelay: `${Math.min(index, 12) * 0.04}s` }}>
        <Link to={`/trips/${trip.id}`} className="trip-photo-link" aria-label={`${t('trip_detail.open')}: ${name}`}>
          {coverPhoto(trip.photos)
            ? <img src={`${API_URL}${coverPhoto(trip.photos)!.url}`} alt="" loading="lazy" />
            : (
              <picture>
                <source srcSet={countryImage(iso, 'avif')} type="image/avif" />
                <img src={countryImage(iso, 'webp')} alt="" loading="lazy" />
              </picture>
            )}
          <span className="trip-photo-shade" />
          <img className="trip-photo-flag" src={countryFlag(iso)} alt="" />
          {status === 'planned' && (
            <span className="trip-photo-countdown"><CalendarClock size={13} /> {plural('planned.chip_in_days', daysBetween(today, trip.arrivalDate))}</span>
          )}
          {status === 'ongoing' && <span className="trip-photo-countdown ongoing">{t('planned.ongoing_chip')}</span>}
          <span className="trip-photo-text">
            <strong>{name}</strong>
            <small>{formatDateRange(trip.arrivalDate, trip.departureDate, lang)}</small>
            <span className="trip-photo-chips">
              <span>{plural('trip_card.days', tripDays(trip.arrivalDate, trip.departureDate))}</span>
              {trip.photos.length > 0 && <span><Camera size={12} /> {trip.photos.length}</span>}
              {trip.entries.length > 0 && <span className={diary.complete ? 'complete' : ''}><NotebookPen size={12} /> {diary.described}/{diary.days}</span>}
              {TransportIcon && <span aria-label={t(`transport.${trip.transportMode}`)}><TransportIcon size={12} /></span>}
            </span>
          </span>
        </Link>

        {/* akce leží mimo odkaz, aby kliknutí neotevřelo detail cesty */}
        <div className="trip-photo-actions">
          <button type="button" title={t('profile.edit')} aria-label={t('profile.edit')} onClick={() => setEditingTripId(trip.id)}>
            <Pencil size={14} />
          </button>
          <ConfirmPopover
            message={t('profile.delete_confirm')} confirmLabel={t('profile.yes')} cancelLabel={t('profile.no')}
            align="end" onConfirm={() => handleDelete(trip.id)}
            renderTrigger={(toggle, open) => (
              <button type="button" className={`delete${open ? ' active' : ''}`} title={t('profile.delete')}
                      aria-label={t('profile.delete')} aria-expanded={open} onClick={toggle}>
                <Trash2 size={14} />
              </button>
            )}
          />
        </div>
      </li>
    );
  };

  return (
    <section className="profile-countries-section">
      {upcoming.length > 0 && (
        <>
          <div className="section-title">
            <h2>{t('planned.upcoming_title')}</h2>
            <span className="trips-count">{plural('profile.trips_count', upcoming.length)}</span>
          </div>
          <ul className="trip-card-grid upcoming">{upcoming.map(renderCard)}</ul>
        </>
      )}

      <div className="section-title">
        <h2>{t('profile.visited_countries')}</h2>
        <span className="trips-count">
          {filtered ? t('trip_filters.shown', { shown: sortedTrips.length, total: pastTrips.length }) : plural('profile.trips_count', pastTrips.length)}
        </span>
      </div>

      {pastTrips.length >= FILTER_FROM && (
        <div className="trip-filters">
          <label className="search-field">
            <Search size={18} />
            <input type="search" className="input" value={filter.query} onChange={(e) => update({ query: e.target.value })}
                   placeholder={t('trip_filters.search')} aria-label={t('trip_filters.search')} />
          </label>
          <select className="input" value={filter.year} onChange={(e) => update({ year: e.target.value })} aria-label={t('trip_filters.year')}>
            <option value="all">{t('trip_filters.all_years')}</option>
            {years.map((year) => <option key={year} value={year}>{year}</option>)}
          </select>
          {continents.length > 1 && (
            <select className="input" value={filter.continent} onChange={(e) => update({ continent: e.target.value })}
                    aria-label={t('trip_filters.continent')}>
              <option value="all">{t('trip_filters.all_continents')}</option>
              {continents.map((code) => <option key={code} value={code}>{t(`continents.${code}`)}</option>)}
            </select>
          )}
          <select className="input" value={filter.sort} onChange={(e) => update({ sort: e.target.value as TripSort })} aria-label={t('trip_filters.sort')}>
            {SORTS.map((sort) => <option key={sort} value={sort}>{t(`trip_filters.sort_${sort}`)}</option>)}
          </select>
        </div>
      )}

      {filtered && sortedTrips.length === 0 ? (
        <div className="card empty-state">
          <span className="empty-icon"><SearchX size={26} /></span>
          <h3>{t('trip_filters.empty_title')}</h3>
          <p>{t('trip_filters.empty_text')}</p>
          <button type="button" className="btn btn-secondary" onClick={() => setFilter(EMPTY_TRIP_FILTER)}>{t('trip_filters.reset')}</button>
        </div>
      ) : sortedTrips.length === 0 ? (
        <div className="card empty-state">
          <span className="empty-icon"><Plane size={26} /></span>
          <h3>{t('main_page.recent_empty_title')}</h3>
          <p>{t('main_page.recent_empty_text')}</p>
        </div>
      ) : (
        <ul className="trip-card-grid">{displayedTrips.map(renderCard)}</ul>
      )}

      {!filtered && sortedTrips.length > VISIBLE_LIMIT && (
        <div className="footer-action">
          <button className="btn btn-secondary" onClick={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? t('profile.show_less') : t('profile.view_all')}
          </button>
        </div>
      )}

      {editingTripId !== null && (
        <AddTripModal key={editingTripId} isOpen onClose={() => setEditingTripId(null)} editTripId={editingTripId} />
      )}
    </section>
  );
};

export default ProfileCountries;
