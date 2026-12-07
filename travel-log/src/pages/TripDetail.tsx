import React, { useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { Camera, CalendarClock, CalendarDays, ChevronLeft, Flag, Globe, Printer, ImagePlus, NotebookPen, Pencil, Route as RouteIcon, Video } from "lucide-react";
import AddTripModal from "../components/AddTripModal";
import PhotoLightbox from "../components/PhotoLightbox";
import TripDiary from "../components/TripDiary";
import TripPlanCard from "../components/TripPlanCard";
import TripReactions from "../components/TripReactions";
import TripCompanions from "../components/TripCompanions";
import TripBudget from "../components/TripBudget";
import TripPacking from "../components/TripPacking";
import { daysBetween, todayIso, tripStatus } from "../utils/tripStatus";
import { useTrips } from "../context/TripContext";
import { useAuth } from "../context/AuthContext";
import { ApiError, socialApi, type TripView } from "../services/socialApi";
import PageHeader from "../components/PageHeader";
import { ErrorState, LoadingState } from "../components/StateMessage";
import PersonAvatar from "../components/PersonAvatar";
import ReportDialog from "../components/ReportDialog";
import LockedTrip from "../components/LockedTrip";
import { useLanguage } from "../context/LanguageContext";
import { transportIcons } from "../data/transport";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { UnsupportedImageError } from "../utils/image";
import { coverPhoto, countMedia, MAX_VIDEO_MB, MEDIA_ACCEPT, MediaTooLargeError, prepareMediaForUpload } from "../utils/media";
import MediaThumb from "../components/MediaThumb";
import { API_URL } from "../config/api";
import { diaryProgress } from "../utils/diary";
import { canGoBack } from "../utils/navigation";
import "../styles/pagesStyles/TripDetail.scss";

// stejný limit hlídá backend (app.storage.max-photos-per-trip)
const MAX_PHOTOS_PER_TRIP = 30;
const DAY_MS = 24 * 60 * 60 * 1000;

const TripDetail: React.FC = () => {
  const { id } = useParams();
  const navigate = useNavigate();
  const { t, plural, lang } = useLanguage();
  const { trips, loading, uploadPhotos, updatePhotoCaption, deletePhoto, reload } = useTrips();
  const { token } = useAuth();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [isEditing, setIsEditing] = useState(false);
  const [reporting, setReporting] = useState(false);
  const [lightboxIndex, setLightboxIndex] = useState<number | null>(null);
  const [uploading, setUploading] = useState(false);
  const [dragOver, setDragOver] = useState(false);
  const [error, setError] = useState("");

  // vlastní cesta je v kontextu cest; cizí cesta (z Aktivity) se načte zvlášť a zobrazí jen pro čtení
  const tripId = Number(id);
  const ownTrip = trips.find((tr) => tr.id === tripId);
  const isOwn = ownTrip !== undefined;
  // failed = porucha (síť, server); nepřístupná cesta (403/404) má jen view = null
  const [foreign, setForeign] = useState<{ id: number; view: TripView | null; failed?: boolean } | null>(null);
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    if (loading || isOwn) return;
    let ignore = false;
    socialApi.trip(token, tripId)
      .then((view) => { if (!ignore) setForeign({ id: tripId, view }); })
      .catch((err) => {
        if (ignore) return;
        const hidden = err instanceof ApiError && (err.status === 403 || err.status === 404);
        setForeign({ id: tripId, view: null, failed: !hidden });
      });
    return () => { ignore = true; };
  }, [loading, isOwn, tripId, token, attempt]);

  const foreignView = foreign?.id === tripId ? foreign.view : null;
  const trip = ownTrip ?? foreignView?.trip;
  const readOnly = !isOwn;

  if (loading || (!isOwn && foreign?.id !== tripId)) return <div className="page"><LoadingState text={t('trip_detail.loading')} className="fullscreen" /></div>;
  if (!isOwn && foreign?.failed) {
    return (
      <div className="page">
        <PageHeader title={t('trip_detail.page_title')} back fallback="/friends" />
        <ErrorState onRetry={() => { setForeign(null); setAttempt((n) => n + 1); }} />
      </div>
    );
  }
  // cizí cestu, kterou nesmí vidět, ukáže jako zamčenou s výzvou ke sledování autora
  if (!trip) return <LockedTrip tripId={tripId} />;

  const countryName = t(`countries.${trip.country.isoCode}`);
  const formatDate = (date: string) =>
    new Date(date).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });
  // délka cesty včetně dne příjezdu i odjezdu
  const TransportIcon = trip.transportMode ? transportIcons[trip.transportMode] : null;
  const days = Math.round((new Date(trip.departureDate).getTime() - new Date(trip.arrivalDate).getTime()) / DAY_MS) + 1;
  const diary = diaryProgress(trip);
  const cover = coverPhoto(trip.photos);
  const media = countMedia(trip.photos);
  const status = tripStatus(trip);

  const handleFiles = async (fileList: FileList | null) => {
    const files = Array.from(fileList ?? []);
    if (files.length === 0) return;
    setError("");

    if (trip.photos.length + files.length > MAX_PHOTOS_PER_TRIP) {
      setError(t('trip_detail.too_many', { max: MAX_PHOTOS_PER_TRIP }));
      return;
    }

    setUploading(true);
    try {
      const prepared: Blob[] = [];
      for (const file of files) {
        try {
          prepared.push(await prepareMediaForUpload(file));
        } catch (err) {
          if (err instanceof MediaTooLargeError) setError(t('trip_detail.video_too_large', { name: file.name, max: MAX_VIDEO_MB }));
          else if (err instanceof UnsupportedImageError) setError(t('trip_detail.unsupported', { name: file.name }));
          else throw err;
        }
      }
      if (prepared.length > 0) {
        await uploadPhotos(trip.id, prepared);
      }
    } catch (err) {
      console.error("Photo upload failed:", err);
      setError(t('trip_detail.upload_failed'));
    } finally {
      setUploading(false);
      if (fileInputRef.current) fileInputRef.current.value = "";
    }
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    setDragOver(false);
    if (!uploading) handleFiles(e.dataTransfer.files);
  };

  const handleDeletePhoto = async (photoId: number) => {
    const remaining = trip.photos.length - 1;
    await deletePhoto(trip.id, photoId);
    // po smazání zůstane otevřená sousední fotka, poslední smazaná fotka galerii zavře
    setLightboxIndex((current) => (remaining === 0 || current === null ? null : Math.min(current, remaining - 1)));
  };

  return (
    <div className="trip-detail-page">
      <div className="page">
      <section className="trip-hero fade-in-up">
        {cover
          ? <img className="trip-hero-image" src={`${API_URL}${cover.url}`} alt="" />
          : (
            <picture>
              <source srcSet={countryImage(trip.country.isoCode, 'avif')} type="image/avif" />
              <source srcSet={countryImage(trip.country.isoCode, 'webp')} type="image/webp" />
              <img className="trip-hero-image" src={countryImage(trip.country.isoCode, 'jpg')} alt="" />
            </picture>
          )}
        <div className="trip-hero-shade" />

        <div className="trip-hero-top">
          <button className="icon-btn icon-btn-glass" onClick={() => (canGoBack() ? navigate(-1) : navigate(readOnly ? '/friends' : '/profile'))} aria-label={t('trip_detail.back')}>
            <ChevronLeft size={22} />
          </button>
          <div className="trip-actions">
            <button className="btn btn-sm trip-glass-button" onClick={() => navigate(`/country/${trip.country.isoCode}`)}>
              <Globe size={16} /> {t('trip_detail.country_detail')}
            </button>
            <Link to={`/trips/${trip.id}/print`} className="btn btn-sm trip-glass-button trip-print" title={t('trip_print.open')}>
              <Printer size={16} /> <span className="trip-print-label">{t('trip_print.open')}</span>
            </Link>
            {readOnly && foreignView ? (
              // autor cizí cesty místo tlačítka úprav
              <>
                <Link to={`/users/${foreignView.owner.id}`} className="btn btn-sm trip-glass-button trip-owner">
                  <PersonAvatar person={foreignView.owner} size={22} /> {foreignView.owner.username}
                </Link>
                <button type="button" className="icon-btn icon-btn-glass trip-report" onClick={() => setReporting(true)}
                        aria-label={t('report.menu_TRIP')} title={t('report.menu_TRIP')}>
                  <Flag size={18} />
                </button>
                {reporting && <ReportDialog targetType="TRIP" targetId={trip.id} onClose={() => setReporting(false)} />}
              </>
            ) : (
              <button className="btn btn-sm btn-primary" onClick={() => setIsEditing(true)}>
                <Pencil size={16} /> {t('trip_detail.edit_trip')}
              </button>
            )}
          </div>
        </div>

        <div className="trip-hero-bottom">
          <img className="nav-flag" src={countryFlag(trip.country.isoCode)} alt={t('detail_page.flag')} />
          <div>
            <p className="trip-hero-eyebrow">{t(`continents.${trip.country.continent}`)}</p>
            <h1>{countryName}</h1>
            <p className="trip-dates">
              <CalendarDays size={16} />
              {formatDate(trip.arrivalDate)} – {formatDate(trip.departureDate)}
            </p>
            <div className="trip-badges">
              <span className="chip chip-glass">{plural('trip_detail.days', days)}</span>
              <span className="chip chip-glass"><Camera size={14} /> {plural('trip_detail.photos', media.photos)}</span>
              {media.videos > 0 && <span className="chip chip-glass"><Video size={14} /> {plural('trip_detail.videos', media.videos)}</span>}
              {status === 'planned'
                ? <span className="chip chip-glass"><CalendarClock size={14} /> {plural('planned.chip_in_days', daysBetween(todayIso(), trip.arrivalDate))}</span>
                : <span className="chip chip-glass"><NotebookPen size={14} /> {t('trip_diary.hero_progress', { described: diary.described, days: diary.days })}</span>}
              {status === 'ongoing' && <span className="chip chip-glass">{t('planned.ongoing_chip')}</span>}
              {trip.routeId && trip.routeName && (
                <Link to={`/routes/${trip.routeId}`} className="chip chip-glass trip-route-chip"><RouteIcon size={14} /> {trip.routeName}</Link>
              )}
              {TransportIcon && trip.transportMode && (
                <span className="chip chip-glass"><TransportIcon size={14} /> {t(`transport.${trip.transportMode}`)}</span>
              )}
            </div>
          </div>
        </div>
      </section>

      <TripCompanions key={trip.id} trip={trip} readOnly={readOnly} onChanged={reload} />

      {status === 'planned' ? (!readOnly && <TripPlanCard trip={trip} />) : (
        <TripDiary trip={trip} readOnly={readOnly} onOpenPhoto={(photoId) => {
          const index = trip.photos.findIndex((p) => p.id === photoId);
          if (index >= 0) setLightboxIndex(index);
        }} />
      )}

      {/* balicí seznam a rozpočet jsou soukromé, u cizí cesty se nezobrazují */}
      {!readOnly && (status !== 'past' || (trip.packing?.length ?? 0) > 0) && <TripPacking trip={trip} />}

      {!readOnly && <TripBudget trip={trip} />}

      <TripReactions tripId={trip.id} variant="full" />

      <main className="trip-detail-layout">
        <section className="card trip-section trip-note">
          <h2>{t('trip_detail.note_title')}</h2>
          {trip.note
            ? <p className="trip-note-text">{trip.note}</p>
            : <p className="trip-empty">{t('trip_detail.no_note')}</p>}
        </section>

        <section className="card trip-section trip-photos">
          <div className="trip-photos-header">
            <h2>{t('trip_detail.photos_title')}</h2>
            <span className="trip-photos-count">{readOnly ? trip.photos.length : `${trip.photos.length} / ${MAX_PHOTOS_PER_TRIP}`}</span>
          </div>

          {!readOnly && <label
            className={`photo-dropzone ${dragOver ? "drag-over" : ""} ${uploading ? "uploading" : ""}`}
            onDragOver={(e) => { e.preventDefault(); setDragOver(true); }}
            onDragLeave={() => setDragOver(false)}
            onDrop={handleDrop}
          >
            <ImagePlus size={28} />
            <span className="dropzone-title">{uploading ? t('trip_detail.uploading') : t('trip_detail.add_photos')}</span>
            <span className="dropzone-hint">{t('trip_detail.drop_hint')}</span>
            <input
              ref={fileInputRef}
              type="file"
              accept={MEDIA_ACCEPT}
              multiple
              disabled={uploading}
              onChange={(e) => handleFiles(e.target.files)}
            />
          </label>}

          {error && <p className="trip-error" role="alert">{error}</p>}

          {trip.photos.length > 0 ? (
            <div className="photo-grid">
              {trip.photos.map((photo, index) => (
                <button key={photo.id} className="photo-thumb" onClick={() => setLightboxIndex(index)}>
                  <MediaThumb photo={photo} alt={photo.caption || t('trip_detail.photo_alt')} />
                  {photo.caption && <span className="photo-caption">{photo.caption}</span>}
                </button>
              ))}
            </div>
          ) : (
            <p className="trip-empty">{t('trip_detail.no_photos')}</p>
          )}
        </section>
      </main>
      </div>

      {lightboxIndex !== null && trip.photos[lightboxIndex] && (
        <PhotoLightbox
          photos={trip.photos}
          index={lightboxIndex}
          onIndexChange={setLightboxIndex}
          onClose={() => setLightboxIndex(null)}
          onSaveCaption={readOnly ? undefined : (photoId, caption) => updatePhotoCaption(trip.id, photoId, caption)}
          onDelete={readOnly ? undefined : handleDeletePhoto}
        />
      )}

      {isEditing && !readOnly && (
        <AddTripModal isOpen={isEditing} onClose={() => setIsEditing(false)} editTripId={trip.id} />
      )}

    </div>
  );
};

export default TripDetail;
