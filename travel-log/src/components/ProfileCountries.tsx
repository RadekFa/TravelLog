import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { Camera, ChevronRight, Pencil, Plane, Trash2 } from "lucide-react";
import { formatDateRange, tripDays } from "../utils/format";
import { useTrips } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import "../styles/componentsStyles/ProfileCountries.scss";
import AddTripModal from "./AddTripModal";
import { countryFlag } from "../utils/countryAssets";

const ProfileCountries = () => {
  const { trips, deleteTrip } = useTrips();
  const { t, lang, plural } = useLanguage();
  const navigate = useNavigate();
  const [isExpanded, setIsExpanded] = useState(false);
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingTripId, setEditingTripId] = useState<number | null>(null);
  const [deleteConfirmId, setDeleteConfirmId] = useState<number | null>(null);
  const sortedTrips = [...trips].sort(
    (a, b) => new Date(b.arrivalDate || 0).getTime() - new Date(a.arrivalDate || 0).getTime()
  );

  const visibleLimit = 6;
  const shouldShowButton = sortedTrips.length > visibleLimit;

  const displayedTrips = isExpanded ? sortedTrips : sortedTrips.slice(0, visibleLimit);

  const handleEditClick = (id: number) => {
    setEditingTripId(id);
    setIsModalOpen(true);
  };

  const handleDeleteConfirm = async (id: number) => {
    try {
      await deleteTrip(id);
      setDeleteConfirmId(null);
    } catch (err) {
      console.error("Failed to delete trip:", err);
    }
  };

  return (
    <section className="profile-countries-section">
      <div className="section-title">
        <h2>{t('profile.visited_countries')}</h2>
        <span className="trips-count">{plural('profile.trips_count', trips.length)}</span>
      </div>

      {sortedTrips.length === 0 ? (
        <div className="card empty-state">
          <span className="empty-icon"><Plane size={26} /></span>
          <h3>{t('main_page.recent_empty_title')}</h3>
          <p>{t('main_page.recent_empty_text')}</p>
        </div>
      ) : (
        <ul className="trip-list card">
          {displayedTrips.map((trip) => (
            <li key={trip.id}>
              <div
                className="trip-row"
                role="link"
                tabIndex={0}
                aria-label={`${t('trip_detail.open')}: ${t(`countries.${trip.country.isoCode}`)}`}
                onClick={() => navigate(`/trips/${trip.id}`)}
                onKeyDown={(e) => { if (e.key === "Enter") navigate(`/trips/${trip.id}`); }}
              >
                <img src={countryFlag(trip.country.isoCode)} alt="" className="country-flag" />
                <div className="trip-row-text">
                  <strong>{t(`countries.${trip.country.isoCode}`)}</strong>
                  <span>
                    {formatDateRange(trip.arrivalDate, trip.departureDate, lang)} · {plural('trip_card.days', tripDays(trip.arrivalDate, trip.departureDate))}
                    {trip.photos.length > 0 && <span className="photo-count-badge"><Camera size={12} /> {trip.photos.length}</span>}
                  </span>
                </div>

                {/* tlačítka nesmí otevřít detail cesty */}
                <div className="card-actions-block" onClick={(e) => e.stopPropagation()} onKeyDown={(e) => e.stopPropagation()}>
                  {deleteConfirmId === trip.id ? (
                    <div className="inline-delete">
                      <span>{t('profile.delete_confirm')}</span>
                      <button className="btn btn-sm btn-danger-solid" onClick={() => handleDeleteConfirm(trip.id)}>{t('profile.yes')}</button>
                      <button className="btn btn-sm btn-ghost" onClick={() => setDeleteConfirmId(null)}>{t('profile.no')}</button>
                    </div>
                  ) : (
                    <>
                      <button className="action-btn" title={t('profile.edit')} aria-label={t('profile.edit')} onClick={() => handleEditClick(trip.id)}>
                        <Pencil size={16} />
                      </button>
                      <button className="action-btn delete" title={t('profile.delete')} aria-label={t('profile.delete')} onClick={() => setDeleteConfirmId(trip.id)}>
                        <Trash2 size={16} />
                      </button>
                    </>
                  )}
                </div>
                <ChevronRight size={18} className="trip-row-chevron" />
              </div>
            </li>
          ))}
        </ul>
      )}

      {shouldShowButton && (
        <div className="footer-action">
          <button className="btn btn-secondary" onClick={() => setIsExpanded(!isExpanded)}>
            {isExpanded ? t('profile.show_less') : t('profile.view_all')}
          </button>
        </div>
      )}

      {isModalOpen && (
        <AddTripModal
          key={editingTripId ?? "new"}
          isOpen={isModalOpen}
          onClose={() => {
            setIsModalOpen(false);
            setEditingTripId(null);
          }}
          editTripId={editingTripId}
        />
      )}
    </section>
  );
};

export default ProfileCountries;