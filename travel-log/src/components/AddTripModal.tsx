import React, { useState, useEffect, useMemo, useRef } from "react";
import { Check, ImagePlus, Play, Search, X } from "lucide-react";
import "../styles/componentsStyles/AddTripModal.scss";
import { useTrips, TRANSPORT_MODES, type TransportMode } from "../context/TripContext";
import { useAlertToast } from "../context/AlertToastContext";
import { transportIcons } from "../data/transport";
import { celebrate } from "../utils/celebrations";
import { UnsupportedImageError } from "../utils/image";
import { isVideoFile, MEDIA_ACCEPT, MediaTooLargeError, prepareMediaForUpload } from "../utils/media";
import { useLanguage } from "../context/LanguageContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { useWishlist } from "../context/WishlistContext";
import RangeCalendar, { type DateRange } from "./RangeCalendar";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { toIsoDate } from "../utils/date";
import { todayIso } from "../utils/tripStatus";
import { formatDateRange, tripDays } from "../utils/format";
import { translationsData } from "../data/translations";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";

// stejný limit hlídá backend (VisitRequest.note)
const NOTE_MAX_LENGTH = 5000;
// stejný limit hlídá backend (app.storage.max-photos-per-trip)
const MAX_PHOTOS_PER_TRIP = 30;
const ALL_COUNTRY_CODES = Object.keys(translationsData.en.countries);

const normalize = (text: string) => text.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase();

type Props = {
  isOpen: boolean;
  onClose: () => void;
  editTripId?: number | null;
  // předvybraný stát (např. při přidání cesty z detailu státu)
  initialCountry?: string;
};

// formulář pro zápis nebo úpravu cesty ve stylu vysouvacího panelu
const AddTripModal: React.FC<Props> = ({ isOpen, onClose, editTripId, initialCountry }) => {
  const { t, lang, plural } = useLanguage();
  const { addTrip, updateTrip, uploadPhotos, trips } = useTrips();
  const { showAlert } = useAlertToast();
  const { showAchievement } = useAchievementToast();
  const { items: wishItems } = useWishlist();

  // modal se připojuje až při otevření, výchozí hodnoty se proto nastaví přímo z upravované cesty
  const tripToEdit = editTripId ? trips.find(trip => trip.id === editTripId) : undefined;

  const [countryCode, setCountryCode] = useState<string | null>(() => tripToEdit?.country.isoCode ?? initialCountry ?? null);
  const [searchText, setSearchText] = useState("");
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const [note, setNote] = useState(() => tripToEdit?.note ?? "");
  const [range, setRange] = useState<DateRange>(() =>
    tripToEdit
      ? { start: new Date(tripToEdit.arrivalDate), end: new Date(tripToEdit.departureDate) }
      : { start: null, end: null }
  );
  const [transportMode, setTransportMode] = useState<TransportMode | null>(() => tripToEdit?.transportMode ?? null);
  // fotky vybrané ve formuláři se nahrají hned po uložení cesty
  const [photos, setPhotos] = useState<{ file: File; preview: string }[]>([]);
  const photoInputRef = useRef<HTMLInputElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const existingPhotos = tripToEdit?.photos.length ?? 0;

  // náhledy fotek se uvolní z paměti při odebrání fotky a při zavření formuláře
  const photosRef = useRef(photos);
  useEffect(() => { photosRef.current = photos; }, [photos]);
  useEffect(() => () => photosRef.current.forEach((photo) => URL.revokeObjectURL(photo.preview)), []);

  const removePhoto = (index: number) => {
    URL.revokeObjectURL(photos[index].preview);
    setPhotos(photos.filter((_, i) => i !== index));
  };

  const addPhotos = (fileList: FileList | null) => {
    const files = Array.from(fileList ?? []).slice(0, Math.max(0, MAX_PHOTOS_PER_TRIP - existingPhotos - photos.length));
    setPhotos((current) => [...current, ...files.map((file) => ({ file, preview: URL.createObjectURL(file) }))]);
    if (photoInputRef.current) photoInputRef.current.value = "";
  };

  const visitedCodes = useMemo(() => new Set(trips.map((trip) => trip.country.isoCode)), [trips]);
  const countries = useMemo(
    () => ALL_COUNTRY_CODES.map((code) => ({ code, name: t(`countries.${code}`) })).sort((a, b) => a.name.localeCompare(b.name, lang)),
    [t, lang]
  );
  const query = normalize(searchText.trim());
  const matches = countries.filter((c) => query === "" || normalize(c.name).includes(query));

  // zavření klávesou Escape a zákaz posouvání stránky pod panelem
  useEffect(() => {
    if (!isOpen) return;
    const onKey = (e: KeyboardEvent) => { if (e.key === "Escape") onClose(); };
    document.addEventListener("keydown", onKey);
    const overflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    return () => {
      document.removeEventListener("keydown", onKey);
      document.body.style.overflow = overflow;
    };
  }, [isOpen, onClose]);

  const isValid = countryCode !== null && range.start !== null && range.end !== null && range.start <= range.end;

  const handleSave = async () => {
    setError("");
    if (!isValid || !countryCode) {
      setError(t('add_trip.err_fill'));
      return;
    }

    setSaving(true);
    try {
      const input = { countryCode, arrivalDate: toIsoDate(range.start!), departureDate: toIsoDate(range.end!), note, transportMode };
      const { tripId, unlocked } = editTripId ? await updateTrip(editTripId, input) : await addTrip(input);

      // fotky: cesta je už uložená, případná chyba fotek se jen ohlásí
      if (photos.length > 0) {
        try {
          const prepared: Blob[] = [];
          for (const photo of photos) {
            try {
              prepared.push(await prepareMediaForUpload(photo.file));
            } catch (err) {
              if (!(err instanceof UnsupportedImageError) && !(err instanceof MediaTooLargeError)) throw err;
            }
          }
          if (prepared.length > 0) await uploadPhotos(tripId, prepared);
          if (prepared.length < photos.length) showAlert(t('add_trip.photos_skipped'), 'error');
        } catch (err) {
          console.error("Photo upload failed:", err);
          showAlert(t('add_trip.photos_failed'), 'error');
        }
      }

      celebrate({
        country: t(`countries.${countryCode}`),
        // cesta do státu ze seznamu přání (s příjezdem po přidání na seznam) splní sen
        // budoucí cesta je naplánovaná, sen se splní a úspěchy přibudou, až začne
        label: toIsoDate(range.start!) > todayIso() ? t('planned.stamp')
          : wishItems.some((w) => w.countryCode === countryCode && !w.fulfilled && toIsoDate(range.start!) >= w.createdAt.slice(0, 10))
            ? t('wishlist.dream_stamp') : t('add_trip.stamp_label'),
        date: range.start!.toLocaleDateString(lang, { day: 'numeric', month: 'short', year: 'numeric' }),
      });
      unlocked.forEach((achievement) => showAchievement({
        code: achievement.code,
        title: t(`achievements.${achievement.code}.title`),
        svgIcon: achievementIcons[achievement.code] ?? fallbackAchievementIcon,
      }));
      onClose();
    } catch (err) {
      console.error("Save trip error:", err);
      const outsideDiary = err instanceof Error && err.message.includes('diary entries outside');
      setError(t(outsideDiary ? 'add_trip.err_diary_dates' : 'add_trip.err_server'));
    } finally {
      setSaving(false);
    }
  };

  if (!isOpen) return null;

  const rangeSummary = range.start && range.end
    ? `${formatDateRange(toIsoDate(range.start), toIsoDate(range.end), lang)} · ${plural('trip_card.days', tripDays(toIsoDate(range.start), toIsoDate(range.end)))}`
    : range.start ? t('add_trip.pick_end') : t('add_trip.pick_start');

  return (
    <div className="sheet-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet" role="dialog" aria-modal="true" aria-labelledby="add-trip-title">
        {countryCode && (
          <div className="sheet-hero">
            <picture>
              <source srcSet={countryImage(countryCode, 'avif')} type="image/avif" />
              <img src={countryImage(countryCode, 'webp')} alt="" />
            </picture>
            <div className="sheet-hero-content">
              <img className="sheet-hero-flag" src={countryFlag(countryCode)} alt="" />
              <div>
                <strong>{t(`countries.${countryCode}`)}</strong>
                <span>{t(`capitals.${countryCode}`)}</span>
              </div>
              {!editTripId && (
                <button type="button" className="btn btn-sm sheet-change" onClick={() => { setCountryCode(null); setTimeout(() => searchRef.current?.focus(), 0); }}>
                  {t('add_trip.change_country')}
                </button>
              )}
            </div>
          </div>
        )}

        <header className="sheet-header">
          <h2 id="add-trip-title">{editTripId ? t('add_trip.edit_title') : t('add_trip.add_title')}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('add_trip.cancel')}><X size={20} /></button>
        </header>

        <div className="sheet-body">
          {!countryCode && (
            <section className="sheet-section">
              <h3><span className="step">1</span>{t('add_trip.country_label')}</h3>
              <label className="search-field">
                <Search size={18} />
                <input ref={searchRef} type="search" className="input" placeholder={t('add_trip.placeholder')} value={searchText}
                       onChange={(e) => setSearchText(e.target.value)} aria-label={t('add_trip.country_label')} autoFocus />
              </label>
              <ul className="country-options" role="listbox" aria-label={t('add_trip.country_label')}>
                {matches.map((c) => (
                  <li key={c.code} role="option" aria-selected={false}>
                    <button type="button" onClick={() => { setCountryCode(c.code); setSearchText(""); setError(""); }}>
                      <img src={countryFlag(c.code)} alt="" />
                      <span>{c.name}</span>
                      {visitedCodes.has(c.code) && <Check size={16} className="option-visited" aria-label={t('explore_page.visited')} />}
                    </button>
                  </li>
                ))}
                {matches.length === 0 && <li className="no-options">{t('explore_page.empty_title')}</li>}
              </ul>
            </section>
          )}

          <section className="sheet-section">
            <h3><span className="step">{countryCode ? 1 : 2}</span>{t('add_trip.range_label')}</h3>
            <p className={`range-summary${range.start && range.end ? ' complete' : ''}`}>{rangeSummary}</p>
            <div className="sheet-calendar">
              <RangeCalendar value={range} onChange={setRange} months={2} />
            </div>
          </section>

          <section className="sheet-section">
            <h3><span className="step">{countryCode ? 2 : 3}</span>{t('add_trip.transport_label')}</h3>
            <div className="transport-options" role="radiogroup" aria-label={t('add_trip.transport_label')}>
              {TRANSPORT_MODES.map((mode) => {
                const Icon = transportIcons[mode];
                const selected = transportMode === mode;
                return (
                  <button key={mode} type="button" role="radio" aria-checked={selected}
                          className={`choice-tile${selected ? ' selected' : ''}`}
                          onClick={() => setTransportMode(selected ? null : mode)}>
                    <span className="choice-icon"><Icon size={24} /></span>
                    <span>{t(`transport.${mode}`)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="sheet-section">
            <h3><span className="step">{countryCode ? 3 : 4}</span>{t('add_trip.photos_label')}</h3>
            <div className="sheet-photos">
              {photos.map((photo, index) => (
                <div key={photo.preview} className="sheet-photo">
                  {isVideoFile(photo.file)
                    ? <><video className="media-video" src={`${photo.preview}#t=0.1`} preload="metadata" muted playsInline /><span className="media-play" aria-hidden><Play size={12} fill="currentColor" /></span></>
                    : <img src={photo.preview} alt="" />}
                  <button type="button" onClick={() => removePhoto(index)} aria-label={t('add_trip.remove_photo')}>
                    <X size={14} />
                  </button>
                </div>
              ))}
              {existingPhotos + photos.length < MAX_PHOTOS_PER_TRIP && (
                <label className="sheet-photo-add">
                  <ImagePlus size={24} />
                  <span>{t('add_trip.add_photos')}</span>
                  <input ref={photoInputRef} type="file" accept={MEDIA_ACCEPT} multiple
                         onChange={(e) => addPhotos(e.target.files)} />
                </label>
              )}
            </div>
            {existingPhotos > 0 && <p className="sheet-hint">{t('add_trip.existing_photos', { count: existingPhotos })}</p>}
          </section>

          <section className="sheet-section">
            <h3><span className="step">{countryCode ? 4 : 5}</span><label htmlFor="trip-note">{t('add_trip.note_label')}</label></h3>
            <textarea id="trip-note" className="input trip-note-input" value={note} onChange={(e) => setNote(e.target.value)}
                      placeholder={t('add_trip.note_placeholder')} maxLength={NOTE_MAX_LENGTH} rows={4} />
            <span className="trip-note-counter">{note.length} / {NOTE_MAX_LENGTH}</span>
          </section>

          {error && <p className="error-message" role="alert">{error}</p>}
        </div>

        <footer className="sheet-footer">
          <button onClick={onClose} className="btn btn-ghost" type="button">{t('add_trip.cancel')}</button>
          <button className="btn btn-primary btn-lg" onClick={handleSave} disabled={!isValid || saving} type="button">
            {editTripId ? t('add_trip.save_btn') : t('add_trip.add_btn')}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default AddTripModal;
