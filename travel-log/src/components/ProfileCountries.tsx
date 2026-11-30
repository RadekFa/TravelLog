import { useState } from "react";
import { Link } from "react-router-dom";
import { CalendarClock, Camera, NotebookPen, Pencil, Plane, Trash2 } from "lucide-react";
import { formatDateRange, tripDays } from "../utils/format";
import { useTrips, type Trip } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { transportIcons } from "../data/transport";
import { diaryProgress } from "../utils/diary";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { daysBetween, plannedTrips, startedTrips, todayIso, tripStatus } from "../utils/tripStatus";
import { coverPhoto } from "../utils/media";
import { API_URL } from "../config/api";
import AddTripModal from "./AddTripModal";
import ConfirmPopover from "./ConfirmPopover";
import "../styles/componentsStyles/ProfileCountries.scss";

const VISIBLE_LIMIT = 8;

// cesty na profilu jako fotokarty: nadcházející cesty s odpočtem a proběhlé cesty
// s vlastní úvodní fotkou (jinak obrázkem státu), termínem, délkou, fotkami a deníkem
const ProfileCountries = () => {
  const { trips, deleteTrip } = useTrips();
  const { t, lang, plural } = useLanguage();
  const [isExpanded, setIsExpanded] = useState(false);
  const [editingTripId, setEditingTripId] = useState<number | null>(null);

  const today = todayIso();
  // naplánované cesty od nejbližší v samostatné sekci, proběhlé od nejnovější
  const upcoming = plannedTrips(trips, today);
  const sortedTrips = startedTrips(trips, today).sort((a, b) => b.arrivalDate.localeCompare(a.arrivalDate));
  const displayedTrips = isExpanded ? sortedTrips : sortedTrips.slice(0, VISIBLE_LIMIT);

  const handleDelete = async (id: number) => {
    try {
      await deleteTrip(id);
    } catch (err) {
      console.error("Failed to delete trip:", err);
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
        <span className="trips-count">{plural('profile.trips_count', sortedTrips.length)}</span>
      </div>

      {sortedTrips.length === 0 ? (
        <div className="card empty-state">
          <span className="empty-icon"><Plane size={26} /></span>
          <h3>{t('main_page.recent_empty_title')}</h3>
          <p>{t('main_page.recent_empty_text')}</p>
        </div>
      ) : (
        <ul className="trip-card-grid">{displayedTrips.map(renderCard)}</ul>
      )}

      {sortedTrips.length > VISIBLE_LIMIT && (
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
