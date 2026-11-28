import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, LoaderCircle, MapPin, X } from "lucide-react";
import type { EntryInput, Trip, TripEntry } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { MOODS, moodIcons, type Mood } from "../data/moods";
import { searchPlaces, type PlaceSuggestion } from "../services/geocodingApi";
import { tripDayList } from "../utils/diary";
import { fromIsoDate } from "../utils/date";
import { API_URL } from "../config/api";
import "../styles/componentsStyles/AddTripModal.scss";
import "../styles/componentsStyles/TripDiary.scss";

// stejné limity hlídá backend (EntryRequest)
const TITLE_MAX_LENGTH = 120;
const TEXT_MAX_LENGTH = 5000;
const PLACE_MAX_LENGTH = 120;

interface Props {
  trip: Trip;
  entry?: TripEntry | null;    // úprava existujícího zápisku
  initialDate?: string;        // předvybraný den u nového zápisku
  onClose: () => void;
  onSave: (input: EntryInput) => Promise<void>;
}

// formulář zápisku v deníku: den, nálada, místo (vyhledání města), text a fotky z cesty
const DiaryEntryModal: React.FC<Props> = ({ trip, entry, initialDate, onClose, onSave }) => {
  const { t, lang } = useLanguage();
  const days = useMemo(() => tripDayList(trip.arrivalDate, trip.departureDate), [trip.arrivalDate, trip.departureDate]);

  const [entryDate, setEntryDate] = useState(entry?.entryDate ?? initialDate ?? days[0]);
  const [title, setTitle] = useState(entry?.title ?? "");
  const [text, setText] = useState(entry?.text ?? "");
  const [mood, setMood] = useState<Mood | null>(entry?.mood ?? null);
  const [place, setPlace] = useState(entry?.placeName ?? "");
  const [coords, setCoords] = useState<{ lat: number; lon: number } | null>(
    entry?.latitude != null && entry?.longitude != null ? { lat: entry.latitude, lon: entry.longitude } : null);
  const [photoIds, setPhotoIds] = useState<number[]>(
    entry ? trip.photos.filter((p) => p.entryId === entry.id).map((p) => p.id) : []);
  const [suggestions, setSuggestions] = useState<PlaceSuggestion[]>([]);
  const [searching, setSearching] = useState(false);
  const [showSuggestions, setShowSuggestions] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const textRef = useRef<HTMLTextAreaElement>(null);

  // našeptávání měst se zpožděním, rozepsaný dotaz se při dalším psaní zruší
  useEffect(() => {
    if (!showSuggestions || place.trim().length < 2) return;
    const controller = new AbortController();
    const timer = setTimeout(() => {
      setSearching(true);
      searchPlaces(place, trip.country.isoCode, lang, controller.signal)
        .then(setSuggestions)
        .catch((err) => { if (err.name !== 'AbortError') setSuggestions([]); })
        .finally(() => setSearching(false));
    }, 300);
    return () => { clearTimeout(timer); controller.abort(); };
  }, [place, showSuggestions, trip.country.isoCode, lang]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
    document.addEventListener('keydown', onKey);
    return () => document.removeEventListener('keydown', onKey);
  }, [onClose]);

  const pickPlace = (suggestion: PlaceSuggestion) => {
    setPlace(suggestion.name);
    setCoords({ lat: suggestion.latitude, lon: suggestion.longitude });
    setShowSuggestions(false);
    textRef.current?.focus();
  };

  const togglePhoto = (id: number) =>
    setPhotoIds((current) => current.includes(id) ? current.filter((p) => p !== id) : [...current, id]);

  const isValid = title.trim().length > 0 || text.trim().length > 0;

  const handleSave = async () => {
    if (!isValid) {
      setError(t('trip_diary.err_empty'));
      return;
    }
    setSaving(true);
    setError("");
    try {
      await onSave({
        entryDate, title, text, mood,
        placeName: place.trim() || null,
        latitude: place.trim() && coords ? coords.lat : null,
        longitude: place.trim() && coords ? coords.lon : null,
        photoIds,
      });
    } catch (err) {
      console.error("Saving diary entry failed:", err);
      setError(t('trip_diary.err_save'));
      setSaving(false);
    }
  };

  const dayLabel = (date: string, index: number) => {
    const formatted = fromIsoDate(date)!.toLocaleDateString(lang, { weekday: 'short', day: 'numeric', month: 'numeric' });
    return `${t('trip_diary.day', { day: index + 1 })} · ${formatted}`;
  };

  return (
    <div className="sheet-overlay" onMouseDown={(e) => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="sheet diary-sheet" role="dialog" aria-modal="true" aria-labelledby="diary-entry-title">
        <header className="sheet-header">
          <h2 id="diary-entry-title">{entry ? t('trip_diary.edit_title') : t('trip_diary.new_title')}</h2>
          <button type="button" className="icon-btn" onClick={onClose} aria-label={t('add_trip.cancel')}><X size={20} /></button>
        </header>

        <div className="sheet-body">
          <section className="sheet-section">
            <h3><label htmlFor="diary-day">{t('trip_diary.day_label')}</label></h3>
            <select id="diary-day" className="input" value={entryDate} onChange={(e) => setEntryDate(e.target.value)}>
              {days.map((day, index) => <option key={day} value={day}>{dayLabel(day, index)}</option>)}
            </select>
          </section>

          <section className="sheet-section">
            <h3>{t('trip_diary.mood_label')}</h3>
            <div className="mood-options" role="radiogroup" aria-label={t('trip_diary.mood_label')}>
              {MOODS.map((code) => {
                const Icon = moodIcons[code];
                const selected = mood === code;
                return (
                  <button key={code} type="button" role="radio" aria-checked={selected}
                          className={`choice-tile mood-${code.toLowerCase()}${selected ? ' selected' : ''}`}
                          onClick={() => setMood(selected ? null : code)}>
                    <span className="choice-icon"><Icon size={24} /></span>
                    <span>{t(`moods.${code}`)}</span>
                  </button>
                );
              })}
            </div>
          </section>

          <section className="sheet-section">
            <h3><label htmlFor="diary-place">{t('trip_diary.place_label')}</label></h3>
            <div className="place-search">
              <label className="search-field">
                <MapPin size={18} />
                <input id="diary-place" className="input" value={place} maxLength={PLACE_MAX_LENGTH} autoComplete="off"
                       placeholder={t('trip_diary.place_placeholder', { country: t(`countries.${trip.country.isoCode}`) })}
                       onChange={(e) => { setPlace(e.target.value); setCoords(null); setShowSuggestions(true); }}
                       onFocus={() => setShowSuggestions(true)}
                       onBlur={() => setTimeout(() => setShowSuggestions(false), 150)} />
                {searching && <LoaderCircle size={16} className="place-spinner" />}
                {!searching && coords && <Check size={16} className="place-located" aria-label={t('trip_diary.place_located')} />}
              </label>
              {showSuggestions && place.trim().length >= 2 && suggestions.length > 0 && (
                <ul className="place-suggestions" role="listbox">
                  {suggestions.map((s) => (
                    <li key={s.id} role="option" aria-selected={false}>
                      <button type="button" onMouseDown={(e) => e.preventDefault()} onClick={() => pickPlace(s)}>
                        <MapPin size={16} />
                        <span><strong>{s.name}</strong>{s.region && <small>{s.region}</small>}</span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>
            <p className="sheet-hint">{coords ? t('trip_diary.place_on_map') : t('trip_diary.place_hint')}</p>
          </section>

          <section className="sheet-section">
            <h3><label htmlFor="diary-title">{t('trip_diary.text_label')}</label></h3>
            <input id="diary-title" className="input diary-title-input" value={title} maxLength={TITLE_MAX_LENGTH}
                   placeholder={t('trip_diary.title_placeholder')} onChange={(e) => setTitle(e.target.value)} />
            <textarea ref={textRef} className="input trip-note-input" value={text} rows={6} maxLength={TEXT_MAX_LENGTH}
                      aria-label={t('trip_diary.text_label')} placeholder={t('trip_diary.text_placeholder')}
                      onChange={(e) => setText(e.target.value)} />
            <span className="trip-note-counter">{text.length} / {TEXT_MAX_LENGTH}</span>
          </section>

          <section className="sheet-section">
            <h3>{t('trip_diary.photos_label')}</h3>
            {trip.photos.length > 0 ? (
              <div className="diary-photo-picker">
                {trip.photos.map((photo) => {
                  const selected = photoIds.includes(photo.id);
                  const elsewhere = !selected && photo.entryId != null && photo.entryId !== entry?.id;
                  return (
                    <button key={photo.id} type="button" className={`diary-photo-option${selected ? ' selected' : ''}`}
                            aria-pressed={selected} onClick={() => togglePhoto(photo.id)}
                            title={elsewhere ? t('trip_diary.photo_elsewhere') : undefined}>
                      <img src={`${API_URL}${photo.url}`} alt={photo.caption || t('trip_detail.photo_alt')} loading="lazy" />
                      {selected && <span className="diary-photo-check"><Check size={14} strokeWidth={3} /></span>}
                      {elsewhere && <span className="diary-photo-elsewhere" />}
                    </button>
                  );
                })}
              </div>
            ) : (
              <p className="sheet-hint">{t('trip_diary.no_trip_photos')}</p>
            )}
          </section>

          {error && <p className="error-message" role="alert">{error}</p>}
        </div>

        <footer className="sheet-footer">
          <button onClick={onClose} className="btn btn-ghost" type="button">{t('add_trip.cancel')}</button>
          <button className="btn btn-primary btn-lg" onClick={handleSave} disabled={!isValid || saving} type="button">
            {entry ? t('trip_diary.save') : t('trip_diary.add')}
          </button>
        </footer>
      </div>
    </div>
  );
};

export default DiaryEntryModal;
