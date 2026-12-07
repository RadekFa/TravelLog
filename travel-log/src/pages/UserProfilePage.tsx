import React, { useEffect, useState } from "react";
import { useNavigate, useParams } from "react-router-dom";
import { startedTrips, travelingSince } from "../utils/tripStatus";
import { canGoBack } from "../utils/navigation";
import { ErrorState, LoadingState } from "../components/StateMessage";
import { Ban, CalendarDays, ChevronLeft, Lock, MessageCircle } from "lucide-react";
import PersonAvatar from "../components/PersonAvatar";
import FriendActionButton from "../components/FriendActionButton";
import ConfirmPopover from "../components/ConfirmPopover";
import { useAlertToast } from "../context/AlertToastContext";
import SimpleWorldMap from "../components/SimpleWorldMap";
import PhotoLightbox from "../components/PhotoLightbox";
import FriendCompare from "../components/FriendCompare";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import type { Trip } from "../context/TripContext";
import { socialApi, type Person, type Profile } from "../services/socialApi";
import { messagesApi } from "../services/messagesApi";
import { countryFlag } from "../utils/countryAssets";
import { formatDateRange } from "../utils/format";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import MediaThumb from "../components/MediaThumb";
import "../styles/pagesStyles/UserProfilePage.scss";

// počet náhledů fotek na kartě cesty, další se otevřou v prohlížeči
const VISIBLE_THUMBNAILS = 5;

// karta cesty jiného cestovatele (jen pro čtení)
const TripCard: React.FC<{ trip: Trip; onOpenPhoto: (index: number) => void }> = ({ trip, onOpenPhoto }) => {
  const { t, lang } = useLanguage();
  const hidden = trip.photos.length - VISIBLE_THUMBNAILS;

  return (
    <li className="profile-trip-card" id={`trip-${trip.id}`}>
      <div className="trip-card-header">
        <img className="trip-card-flag" src={countryFlag(trip.country.isoCode)} alt="" />
        <div>
          <h3>{t(`countries.${trip.country.isoCode}`)}</h3>
          <span className="trip-card-dates"><CalendarDays size={14} /> {formatDateRange(trip.arrivalDate, trip.departureDate, lang)}</span>
        </div>
      </div>
      {trip.note && <p className="trip-card-note">{trip.note}</p>}
      {trip.photos.length > 0 && (
        <div className="trip-card-photos">
          {trip.photos.slice(0, VISIBLE_THUMBNAILS).map((photo, index) => (
            <button key={photo.id} onClick={() => onOpenPhoto(index)} className="trip-card-thumb">
              <MediaThumb photo={photo} alt={photo.caption || t('trip_detail.photo_alt')} />
              {index === VISIBLE_THUMBNAILS - 1 && hidden > 0 && (
                <span className="more-photos">{t('profile_view.more_photos', { count: hidden })}</span>
              )}
            </button>
          ))}
        </div>
      )}
    </li>
  );
};

const UserProfilePage: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { token, user } = useAuth();
  const { t, plural, lang } = useLanguage();
  const { showAlert } = useAlertToast();
  const [profile, setProfile] = useState<Profile | null>(null);
  const [failed, setFailed] = useState(false);
  const [lightbox, setLightbox] = useState<{ trip: Trip; index: number } | null>(null);
  // změna vztahu (např. přidání přítele) načte profil znovu, protože může zpřístupnit jeho obsah
  const [reloadKey, setReloadKey] = useState(0);

  useEffect(() => {
    let ignore = false;
    socialApi.profile(token, Number(id))
      .then((data) => { if (!ignore) { setProfile(data); setFailed(false); } })
      .catch(() => { if (!ignore) setFailed(true); });
    return () => { ignore = true; };
  }, [token, id, reloadKey]);

  // při přímém otevření odkazu není kam se vracet – pak do Komunity
  const goBack = () => (canGoBack() ? navigate(-1) : navigate('/friends'));

  if (failed || !profile) {
    return (
      <div className="user-profile-page">
        <div className="page">
          <div className="page-header">
            <div className="page-header-text">
              <button type="button" className="page-back" onClick={goBack}><ChevronLeft size={18} /> {t('common.back')}</button>
            </div>
          </div>
          {failed
            ? <ErrorState text={t('profile_view.not_found')} onRetry={() => { setFailed(false); setReloadKey((key) => key + 1); }} />
            : <LoadingState />}
        </div>
      </div>
    );
  }

  const person = profile.user;
  const updatePerson = (changed: Person) => {
    setProfile({ ...profile, user: changed });
    setReloadKey((key) => key + 1);
  };

  // zablokování zruší přátelství a skryje obsah profilu (profil se načte znovu)
  const blockPerson = async () => {
    try {
      updatePerson(await socialApi.block(token, person.id));
      showAlert(t('blocking.blocked_toast', { name: person.username }), 'success');
    } catch {
      showAlert(t('social.action_failed'), 'error');
    }
  };

  // osobní konverzace: s přítelem hned, s ostatními jako žádost o zprávu
  const openChat = async () => {
    try {
      const conversation = await messagesApi.openDirect(token, person.id);
      navigate(`/messages/${conversation.id}`);
    } catch {
      showAlert(t('messages.open_failed'), 'error');
    }
  };

  const trips = profile.trips ?? [];
  // statistiky profilu počítají jen cesty, které už začaly
  const countryCodes = new Set(startedTrips(trips).map((trip) => trip.country.isoCode));
  const continents = new Set(startedTrips(trips).map((trip) => trip.country.continent));
  const since = travelingSince(profile.registrationYear, trips);

  return (
    <div className="user-profile-page">
      <div className="page">
      <header className="user-profile-header fade-in-up">
        <button className="icon-btn icon-btn-glass user-profile-back" onClick={goBack} aria-label={t('common.back')}>
          <ChevronLeft size={22} />
        </button>
        <div className="user-profile-identity">
          <PersonAvatar person={person} size={112} className="user-profile-avatar" />
          <div>
            {/* stejné pořadí jako na vlastním profilu: jméno, pod ním @přezdívka */}
            <h1>{person.fullName || person.username}</h1>
            <p className="user-profile-username">@{person.username}</p>
            <p className="user-profile-follows">
              <strong>{profile.followers}</strong> {plural('follows.followers', profile.followers)}
              <span aria-hidden> · </span>
              <strong>{profile.following}</strong> {plural('follows.following', profile.following)}
            </p>
            {since && <p className="user-profile-since">{t('profile_view.traveling_since', { year: since })}</p>}
          </div>
        </div>
        <div className="user-profile-actions">
          <FriendActionButton person={person} onChange={updatePerson} allowRemove />
          {person.relation !== "BLOCKED" && user?.id !== person.id && (
            <button className="btn btn-outline btn-sm" onClick={openChat}>
              <MessageCircle size={16} aria-hidden /> {t('messages.write')}
            </button>
          )}
          {person.relation !== "BLOCKED" && (
            <ConfirmPopover
              message={t('blocking.confirm', { name: person.username })} confirmLabel={t('blocking.block')} cancelLabel={t('common.no')}
              align="end" onConfirm={() => blockPerson()}
              renderTrigger={(toggle, open) => (
                <button className="btn btn-outline btn-sm" onClick={toggle} aria-expanded={open}
                        title={t('blocking.block')} aria-label={t('blocking.block')}>
                  <Ban size={16} />
                </button>
              )}
            />
          )}
        </div>
      </header>

      <main className="user-profile-content">
        {!profile.visible ? (
          <section className="card user-profile-card user-profile-locked">
            <Lock size={36} />
            {person.relation === "BLOCKED" ? (
              <>
                <h2>{t('blocking.profile_title')}</h2>
                <p>{t('blocking.profile_text', { name: person.username })}</p>
              </>
            ) : person.relation === "FRIEND" ? (
              <>
                <h2>{t('profile_view.private_title')}</h2>
                <p>{t('profile_view.private_text', { name: person.username })}</p>
              </>
            ) : (
              <>
                <h2>{t('profile_view.not_public_title')}</h2>
                <p>{t('profile_view.not_public_text', { name: person.username })}</p>
              </>
            )}
          </section>
        ) : (
          <>
            <section className="card user-profile-card user-profile-overview">
              <div className="user-profile-stats">
                <span className="stat-pill">{plural('profile_view.countries', countryCodes.size)}</span>
                <span className="stat-pill">{plural('profile_view.continents', continents.size)}</span>
              </div>
              <SimpleWorldMap visitedCodes={countryCodes} />
            </section>

            {user && user.id !== person.id && <FriendCompare friendName={person.username} friendCountries={countryCodes} />}

            <section className="card user-profile-card">
              <h2>{t('profile_view.achievements_title')}</h2>
              {profile.achievements && profile.achievements.length > 0 ? (
                <ul className="user-profile-achievements">
                  {profile.achievements.map((achievement) => (
                    <li key={achievement.code} title={t(`achievements.${achievement.code}.description`)}>
                      <span
                        className="achievement-icon"
                        dangerouslySetInnerHTML={{ __html: achievementIcons[achievement.code] ?? fallbackAchievementIcon }}
                      />
                      <strong>{t(`achievements.${achievement.code}.title`)}</strong>
                      <span>{new Date(achievement.earnedAt).toLocaleDateString(lang)}</span>
                    </li>
                  ))}
                </ul>
              ) : (
                <p className="empty-hint">{t('profile_view.no_achievements')}</p>
              )}
            </section>

            <section className="card user-profile-card">
              <h2>{t('profile_view.trips_title')}</h2>
              {trips.length > 0 ? (
                <ul className="user-profile-trips">
                  {trips.map((trip) => (
                    <TripCard key={trip.id} trip={trip} onOpenPhoto={(index) => setLightbox({ trip, index })} />
                  ))}
                </ul>
              ) : (
                <p className="empty-hint">{t('profile_view.no_trips')}</p>
              )}
            </section>
          </>
        )}
      </main>
      </div>

      {lightbox && (
        <PhotoLightbox
          photos={lightbox.trip.photos}
          index={lightbox.index}
          onIndexChange={(index) => setLightbox({ ...lightbox, index })}
          onClose={() => setLightbox(null)}
        />
      )}

    </div>
  );
};

export default UserProfilePage;
