import React, { useEffect, useMemo, useRef, useState } from "react";
import { BookHeart, Building2, Check, MapPin, NotebookPen, Pencil, Plus, Sparkles, Trash2 } from "lucide-react";
import { useTrips, type EntryInput, type Trip, type TripEntry } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { moodIcons } from "../data/moods";
import { XP_RULES } from "../services/gamificationApi";
import { celebrate } from "../utils/celebrations";
import { fromIsoDate } from "../utils/date";
import { DIARY_MIN_DAYS, diaryProgress, diaryStops, distinctPlaces, dominantMood, entriesByDay, tripDayList, type DiaryStop } from "../utils/diary";
import MediaThumb from "./MediaThumb";
import ConfirmPopover from "./ConfirmPopover";
import DiaryEntryModal from "./DiaryEntryModal";
import DiaryMap from "./DiaryMap";
import "../styles/componentsStyles/TripDiary.scss";

interface Props {
  trip: Trip;
  onOpenPhoto: (photoId: number) => void;
  // cesta jiného cestovatele: deník se jen čte (bez přidávání, úprav a bodů)
  readOnly?: boolean;
}

type Editor = { entry: TripEntry | null; date?: string };
const RING_RADIUS = 34;
const RING_LENGTH = 2 * Math.PI * RING_RADIUS;
const placeKey = (name: string) => name.trim().toLocaleLowerCase();

// kruh s podílem popsaných dní; po dokončení se změní v pečeť
const ProgressRing: React.FC<{ percent: number; complete: boolean; label: string; caption: string }> = ({ percent, complete, label, caption }) => (
  <div className={`diary-ring${complete ? ' complete' : ''}`} role="img" aria-label={`${label} ${caption}`}>
    <svg viewBox="0 0 84 84">
      <circle cx="42" cy="42" r={RING_RADIUS} className="diary-ring-track" />
      <circle cx="42" cy="42" r={RING_RADIUS} className="diary-ring-fill"
              strokeDasharray={RING_LENGTH} strokeDashoffset={RING_LENGTH * (1 - percent / 100)} />
    </svg>
    <span className="diary-ring-content">
      {complete ? <BookHeart size={26} /> : <strong>{label}</strong>}
      <small>{caption}</small>
    </span>
  </div>
);

// deník cesty: pokrok po dnech, mapa měst a časová osa zápisků s body a úspěchy
const TripDiary: React.FC<Props> = ({ trip, onOpenPhoto, readOnly = false }) => {
  const { t, plural, lang } = useLanguage();
  const { trips, addEntry, updateEntry, deleteEntry } = useTrips();
  const { showAchievement } = useAchievementToast();

  const [editor, setEditor] = useState<Editor | null>(null);
  const [xpPop, setXpPop] = useState<{ key: number; xp: number; city: boolean } | null>(null);
  const [highlight, setHighlight] = useState<string | null>(null);
  const [activeStop, setActiveStop] = useState<number | null>(null);
  const savedByUser = useRef(false);

  const days = useMemo(() => tripDayList(trip.arrivalDate, trip.departureDate), [trip.arrivalDate, trip.departureDate]);
  const progress = diaryProgress(trip);
  const byDay = useMemo(() => entriesByDay(trip.entries), [trip.entries]);
  const stops = useMemo(() => diaryStops(trip.entries), [trip.entries]);
  const cities = distinctPlaces(trip.entries);
  const mood = dominantMood(trip.entries);
  const MoodIcon = mood ? moodIcons[mood] : null;
  const diaryXp = trip.entries.length * XP_RULES.entries + cities * XP_RULES.cities;
  const countryName = t(`countries.${trip.country.isoCode}`);

  // dokončení celého deníku oslavíme, ale jen hned po uložení zápisku (ne při otevření stránky)
  const wasComplete = useRef(progress.complete);
  useEffect(() => {
    if (progress.complete && !wasComplete.current && savedByUser.current) {
      celebrate({ country: countryName, label: t('trip_diary.complete_stamp'), date: plural('trip_detail.days', progress.days) });
    }
    wasComplete.current = progress.complete;
    savedByUser.current = false;
  }, [progress.complete, progress.days, countryName, t, plural]);

  // po zobrazení odletu bodů bublinu zase schováme
  useEffect(() => {
    if (!xpPop) return;
    const timer = setTimeout(() => setXpPop(null), 2400);
    return () => clearTimeout(timer);
  }, [xpPop]);

  const firstEmptyDay = days.find((d) => !byDay.has(d)) ?? days[days.length - 1];

  const formatDay = (date: string, options: Intl.DateTimeFormatOptions) => fromIsoDate(date)!.toLocaleDateString(lang, options);

  const scrollTo = (id: string, key: string) => {
    document.getElementById(id)?.scrollIntoView({ behavior: 'smooth', block: 'center' });
    setHighlight(key);
    setTimeout(() => setHighlight((current) => current === key ? null : current), 1600);
  };

  const openDay = (date: string) => {
    if (byDay.has(date)) scrollTo(`diary-day-${date}`, date);
    else if (!readOnly) setEditor({ entry: null, date });
  };

  const selectStop = (stop: DiaryStop) => {
    setActiveStop(stop.order);
    scrollTo(`diary-entry-${stop.entryIds[0]}`, `entry-${stop.entryIds[0]}`);
  };

  const handleSave = async (input: EntryInput) => {
    const editing = editor?.entry ?? null;
    // město je nové, pokud ho uživatel ve stejném státě ještě nemá v žádném jiném zápisku
    const knownPlaces = new Set(trips
      .filter((tr) => tr.country.isoCode === trip.country.isoCode)
      .flatMap((tr) => tr.entries)
      .filter((e) => e.id !== editing?.id && e.placeName)
      .map((e) => placeKey(e.placeName!)));
    const newCity = !!input.placeName && !knownPlaces.has(placeKey(input.placeName));

    savedByUser.current = true;
    const unlocked = editing ? await updateEntry(trip.id, editing.id, input) : await addEntry(trip.id, input);
    setEditor(null);

    const xp = (editing ? 0 : XP_RULES.entries) + (newCity ? XP_RULES.cities : 0);
    if (xp > 0) setXpPop({ key: Date.now(), xp, city: newCity });
    unlocked.forEach((achievement) => showAchievement({
      code: achievement.code,
      title: t(`achievements.${achievement.code}.title`),
      svgIcon: achievementIcons[achievement.code] ?? fallbackAchievementIcon,
    }));
  };

  const remaining = progress.days - progress.described;
  const status = readOnly
    ? t('trip_diary.status_readonly', { described: progress.described, days: progress.days })
    : progress.complete
    ? (progress.countsForAchievement ? t('trip_diary.status_complete_achievement') : t('trip_diary.status_complete'))
    : progress.days >= DIARY_MIN_DAYS
      ? plural('trip_diary.status_remaining', remaining)
      : t('trip_diary.status_short');

  return (
    <section className="card trip-diary fade-in-up">
      <header className="diary-header">
        <div className="diary-heading">
          <span className="fact-icon tone-azure"><NotebookPen size={18} /></span>
          <div>
            <h2>{t('trip_diary.title')}</h2>
            <p className={`diary-status${progress.complete ? ' complete' : ''}`}>{status}</p>
          </div>
        </div>
        <div className="diary-header-side">
          <ProgressRing percent={progress.percent} complete={progress.complete}
                        label={`${progress.described}/${progress.days}`}
                        caption={progress.complete ? t('trip_diary.ring_complete') : t('trip_diary.ring_days')} />
          {xpPop && (
            <span key={xpPop.key} className="xp-pop" aria-live="polite">
              +{xpPop.xp} XP{xpPop.city && <small><Building2 size={12} /> {t('trip_diary.new_city')}</small>}
            </span>
          )}
        </div>
      </header>

      <div className="diary-toolbar">
        <div className="diary-stats">
          <span className="chip">{plural('trip_diary.entries', trip.entries.length)}</span>
          <span className="chip"><Building2 size={14} /> {plural('trip_diary.cities', cities)}</span>
          {MoodIcon && mood && <span className="chip"><MoodIcon size={14} /> {t(`moods.${mood}`)}</span>}
          {diaryXp > 0 && !readOnly && <span className="chip chip-accent"><Sparkles size={14} /> {t('trip_diary.xp_earned', { xp: diaryXp })}</span>}
        </div>
        {!readOnly && (
          <button type="button" className="btn btn-primary btn-sm" onClick={() => setEditor({ entry: null, date: firstEmptyDay })}>
            <Plus size={16} /> {t('trip_diary.new_entry')}
          </button>
        )}
      </div>

      <ol className="diary-days" aria-label={t('trip_diary.days_label')}>
        {days.map((date, index) => {
          const dayEntries = byDay.get(date);
          const dayMood = dayEntries?.find((e) => e.mood)?.mood;
          // u cizí cesty nepopsaný den nenabízí přidání
          const DayIcon = dayMood ? moodIcons[dayMood] : dayEntries ? Check : readOnly ? null : Plus;
          return (
            <li key={date} style={{ animationDelay: `${Math.min(index, 20) * 0.03}s` }}>
              <button type="button" className={`diary-day${dayEntries ? ' filled' : ''}`} onClick={() => openDay(date)}
                      disabled={readOnly && !dayEntries}
                      aria-label={`${t('trip_diary.day', { day: index + 1 })}, ${formatDay(date, { day: 'numeric', month: 'long' })}${dayEntries || readOnly ? '' : ` – ${t('trip_diary.add_for_day')}`}`}>
                <span className="diary-day-weekday">{formatDay(date, { weekday: 'short' })}</span>
                <strong>{formatDay(date, { day: 'numeric' })}</strong>
                {DayIcon && <span className="diary-day-icon"><DayIcon size={14} strokeWidth={2.5} /></span>}
              </button>
            </li>
          );
        })}
      </ol>

      {stops.length > 0 && (
        <DiaryMap isoCode={trip.country.isoCode} areaKm2={trip.country.areaKm2} stops={stops}
                  activeOrder={activeStop} onSelect={selectStop} />
      )}

      {trip.entries.length === 0 ? (
        <div className="diary-empty">
          <span className="diary-empty-art" aria-hidden="true"><NotebookPen size={34} /></span>
          {readOnly ? <h3>{t('trip_diary.empty_readonly')}</h3> : (
            <>
              <h3>{t('trip_diary.empty_title')}</h3>
              <p>{t('trip_diary.empty_text', { entryXp: XP_RULES.entries, cityXp: XP_RULES.cities })}</p>
              <button type="button" className="btn btn-primary" onClick={() => setEditor({ entry: null, date: days[0] })}>
                <Plus size={16} /> {t('trip_diary.first_entry')}
              </button>
            </>
          )}
        </div>
      ) : (
        <ol className="diary-timeline">
          {days.map((date, index) => {
            const dayEntries = byDay.get(date);
            // u cizí cesty se nepopsané dny na časové ose nevypisují
            if (!dayEntries && readOnly) return null;
            if (!dayEntries) {
              return (
                <li key={date} className="diary-timeline-day empty">
                  <span className="diary-node" />
                  <button type="button" className="diary-missing" onClick={() => setEditor({ entry: null, date })}>
                    <span>{t('trip_diary.day', { day: index + 1 })} · {formatDay(date, { weekday: 'short', day: 'numeric', month: 'numeric' })}</span>
                    <span className="diary-missing-add"><Plus size={14} /> {t('trip_diary.add_for_day')}</span>
                  </button>
                </li>
              );
            }
            return (
              <li key={date} id={`diary-day-${date}`} className={`diary-timeline-day${highlight === date ? ' highlight' : ''}`}>
                <span className="diary-node filled">{index + 1}</span>
                <div className="diary-day-content">
                  <p className="diary-day-heading">
                    <strong>{t('trip_diary.day', { day: index + 1 })}</strong>
                    <span>{formatDay(date, { weekday: 'long', day: 'numeric', month: 'long' })}</span>
                  </p>
                  {dayEntries.map((entry) => {
                    const EntryMood = entry.mood ? moodIcons[entry.mood] : null;
                    const photos = trip.photos.filter((p) => p.entryId === entry.id);
                    const stop = stops.find((s) => s.entryIds.includes(entry.id));
                    return (
                      <article key={entry.id} id={`diary-entry-${entry.id}`}
                               className={`diary-entry${highlight === `entry-${entry.id}` ? ' highlight' : ''}`}>
                        <header>
                          {EntryMood && entry.mood && (
                            <span className={`diary-mood mood-${entry.mood.toLowerCase()}`} title={t(`moods.${entry.mood}`)}>
                              <EntryMood size={18} />
                            </span>
                          )}
                          <div className="diary-entry-title">
                            {entry.title && <h3>{entry.title}</h3>}
                            {entry.placeName && (
                              <button type="button" className="diary-place" disabled={!stop}
                                      onClick={() => stop && setActiveStop(stop.order)}>
                                <MapPin size={13} /> {entry.placeName}{stop && <span className="diary-place-order">{stop.order}</span>}
                              </button>
                            )}
                          </div>
                          {!readOnly && <div className="diary-entry-actions">
                            <button type="button" className="icon-btn icon-btn-sm" onClick={() => setEditor({ entry })}
                                    aria-label={t('trip_diary.edit_entry')}><Pencil size={15} /></button>
                            <ConfirmPopover
                              message={t('trip_diary.delete_confirm')}
                              confirmLabel={t('trip_detail.yes')}
                              cancelLabel={t('trip_detail.no')}
                              align="end"
                              onConfirm={() => deleteEntry(trip.id, entry.id)}
                              renderTrigger={(toggle, open) => (
                                <button type="button" className={`icon-btn icon-btn-sm diary-delete${open ? ' active' : ''}`}
                                        onClick={toggle} aria-label={t('trip_diary.delete_entry')}><Trash2 size={15} /></button>
                              )}
                            />
                          </div>}
                        </header>
                        {entry.text && <p className="diary-entry-text">{entry.text}</p>}
                        {photos.length > 0 && (
                          <div className="diary-entry-photos">
                            {photos.map((photo) => (
                              <button key={photo.id} type="button" onClick={() => onOpenPhoto(photo.id)}>
                                <MediaThumb photo={photo} alt={photo.caption || t('trip_detail.photo_alt')} />
                              </button>
                            ))}
                          </div>
                        )}
                      </article>
                    );
                  })}
                </div>
              </li>
            );
          })}
        </ol>
      )}

      {editor && (
        <DiaryEntryModal trip={trip} entry={editor.entry} initialDate={editor.date}
                         onClose={() => setEditor(null)} onSave={handleSave} />
      )}
    </section>
  );
};

export default TripDiary;
