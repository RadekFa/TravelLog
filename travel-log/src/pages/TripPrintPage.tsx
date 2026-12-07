import React, { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Check, Images, Plane, Printer } from "lucide-react";
import { useTrips, type Trip, type TripEntry, type TripPhoto } from "../context/TripContext";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useSettings } from "../context/SettingsContext";
import { socialApi } from "../services/socialApi";
import { moodIcons } from "../data/moods";
import { transportIcons } from "../data/transport";
import { API_URL } from "../config/api";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { coverPhoto } from "../utils/media";
import { tripDays } from "../utils/format";
import { canGoBack } from "../utils/navigation";
import { routeSketch, shorten } from "../utils/tripPrint";
import "@fontsource/caveat/latin-500.css";
import "@fontsource/caveat/latin-ext-500.css";
import "../styles/pagesStyles/TripPrintPage.scss";

const GALLERY_LIMIT = 12;
const ENTRY_PHOTOS = 3;
// na jedné A4: polaroidy dole, nejvýš tolik dní v přehledu a takhle dlouhé texty zápisků
const PAGE_STRIP = 4;
const PAGE_DAYS = 10;
const PAGE_TEXT = 150;

type Layout = "page" | "full";

const photoSrc = (photo: TripPhoto) => `${API_URL}${photo.url}`;

// fotka jako polaroid nalepený páskou; náklon se střídá, aby stránka nepůsobila strojově
const Polaroid: React.FC<{ src: string; caption?: string | null; index: number; size?: "large" | "small" }> = ({ src, caption, index, size = "small" }) => (
  <figure className={`polaroid ${size} tilt-${index % 4}`}>
    <span className="tape" aria-hidden />
    <img src={src} alt={caption ?? ""} />
    {caption && <figcaption>{caption}</figcaption>}
  </figure>
);

// náčrt trasy podle míst v zápiscích: body v pořadí dnů spojené čárkovanou čarou, na konci letadlo
const RouteSketch: React.FC<{ entries: TripEntry[] }> = ({ entries }) => {
  const { t } = useLanguage();
  const sketch = routeSketch(entries);
  if (!sketch) return null;
  const end = sketch.points[sketch.points.length - 1];
  return (
    <section className="journal-route">
      <h2 className="hand">{t("trip_print.route")}</h2>
      <svg viewBox={`0 0 ${sketch.width} ${sketch.height}`} role="img" aria-label={t("trip_print.route")}>
        <polyline points={sketch.points.map((p) => `${p.x},${p.y}`).join(" ")} />
        {sketch.points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={i === sketch.points.length - 1 ? 0 : 4.5} />
            <text x={p.x > sketch.width / 2 ? p.x - 10 : p.x + 10} y={p.y - 9} className="label"
                  textAnchor={p.x > sketch.width / 2 ? "end" : "start"}>{p.label}</text>
          </g>
        ))}
        <g transform={`translate(${end.x - 11}, ${end.y - 11})`} className="plane">
          <Plane size={22} />
        </g>
      </svg>
    </section>
  );
};

// palubní lístek: odkud → kam, termín a čísla cesty
const BoardingPass: React.FC<{ trip: Trip; author: string; home: string | null; photoCount: number }> = ({ trip, author, home, photoCount }) => {
  const { t, plural, lang } = useLanguage();
  const iso = trip.country.isoCode;
  const days = tripDays(trip.arrivalDate, trip.departureDate);
  const TransportIcon = trip.transportMode ? transportIcons[trip.transportMode] : Plane;
  const dateShort = (date: string) => new Date(date).toLocaleDateString(lang, { day: "numeric", month: "numeric", year: "numeric" });
  return (
    <div className="boarding-pass">
      <div className="boarding-main">
        <p className="boarding-label">{t("trip_print.boarding")}</p>
        <p className="boarding-route">
          <span>{(home ?? "··").toUpperCase()}</span>
          <TransportIcon size={22} aria-hidden />
          <span>{iso.toUpperCase()}</span>
        </p>
        <dl>
          <div><dt>{t("trip_print.passenger")}</dt><dd>{author}</dd></div>
          <div><dt>{t("trip_print.date")}</dt><dd>{dateShort(trip.arrivalDate)} – {dateShort(trip.departureDate)}</dd></div>
          <div><dt>{t("trip_print.length")}</dt><dd>{days} {plural("trip_print.days", days)}</dd></div>
          <div><dt>{t("trip_print.diary_field")}</dt><dd>{trip.entries.length} {plural("trip_print.entries", trip.entries.length)} · {photoCount} {plural("trip_print.photos", photoCount)}</dd></div>
        </dl>
      </div>
      <div className="boarding-stub" aria-hidden>
        <span>{iso.toUpperCase()}</span>
        <i className="barcode" />
      </div>
    </div>
  );
};

// titulní část: nadpis, polaroid s titulní fotkou, palubní lístek a popisek cesty
const Cover: React.FC<{ trip: Trip; author: string; home: string | null; cover: TripPhoto | null; photoCount: number }> = ({ trip, author, home, cover, photoCount }) => {
  const { t } = useLanguage();
  const iso = trip.country.isoCode;
  const companions = trip.companions ?? [];
  return (
    <header className="journal-cover">
      <div className="journal-cover-title">
        <p className="journal-kicker">{t("trip_print.title")}</p>
        <h1 className="hand"><img src={countryFlag(iso)} alt="" /> {t(`countries.${iso}`)}</h1>
        <p className="journal-author">
          {t("trip_print.author", { name: author })}
          {companions.length > 0 && ` ${t("trip_print.with", { names: companions.map((c) => `@${c.username}`).join(", ") })}`}
        </p>
      </div>
      {/* popisek titulní fotky jen tehdy, když se neopakuje u zápisku */}
      <Polaroid src={cover ? photoSrc(cover) : countryImage(iso, "jpg")} caption={cover?.entryId ? null : cover?.caption}
                index={0} size="large" />
      <BoardingPass trip={trip} author={author} home={home} photoCount={photoCount} />
      {trip.note && <p className="journal-note hand">{trip.note}</p>}
    </header>
  );
};

const EntryBlock: React.FC<{ entry: TripEntry; photos: TripPhoto[]; index: number }> = ({ entry, photos, index }) => {
  const { t } = useLanguage();
  const MoodIcon = entry.mood ? moodIcons[entry.mood] : null;
  return (
    <article className={`journal-entry${photos.length ? " with-photos" : ""}`}>
      <div className="journal-entry-text">
        {entry.title && <h4 className="hand">{entry.title}</h4>}
        <p className="journal-entry-meta">
          {entry.placeName && <span>{entry.placeName}</span>}
          {MoodIcon && <span><MoodIcon size={13} aria-hidden /> {t(`moods.${entry.mood}`)}</span>}
        </p>
        {entry.text && <p className="journal-entry-body">{entry.text}</p>}
      </div>
      {photos.length > 0 && (
        <div className="journal-entry-photos">
          {photos.slice(0, ENTRY_PHOTOS).map((photo, i) => (
            <Polaroid key={photo.id} src={photoSrc(photo)} caption={photo.caption} index={index + i} />
          ))}
        </div>
      )}
    </article>
  );
};

const useDays = (entries: TripEntry[]) => useMemo(() => {
  const sorted = [...entries].sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.id - b.id);
  const groups = new Map<string, TripEntry[]>();
  sorted.forEach((entry) => groups.set(entry.entryDate, [...(groups.get(entry.entryDate) ?? []), entry]));
  return [...groups.entries()];
}, [entries]);

const useDayLabel = (trip: Trip) => {
  const { lang } = useLanguage();
  // „pátek 4. září“ -> „Pátek 4. září“ (velké jen první písmeno, ne měsíc)
  return {
    label: (date: string) => {
      const text = new Date(date).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
      return text.charAt(0).toLocaleUpperCase(lang) + text.slice(1);
    },
    number: (date: string) => tripDays(trip.arrivalDate, date),
  };
};

interface JournalProps {
  trip: Trip;
  author: string;
  home: string | null;
  photos: TripPhoto[];   // fotky vybrané k tisku
  cover: TripPhoto | null;
}

// celý deník: dny se všemi zápisky a fotkami, na konci koláž vzpomínek (klidně na více stran)
const FullJournal: React.FC<JournalProps> = ({ trip, author, home, photos, cover }) => {
  const { t, plural, lang } = useLanguage();
  const byDay = useDays(trip.entries);
  const day = useDayLabel(trip);
  const videos = trip.photos.filter((p) => p.video).length;
  const gallery = photos.filter((p) => p.entryId === null && p.id !== cover?.id).slice(0, GALLERY_LIMIT);

  // pořadí fotek napříč dny (střídání náklonu polaroidů)
  const offsets = new Map<number, number>();
  let offset = 0;
  byDay.forEach(([, entries]) => entries.forEach((entry) => {
    offsets.set(entry.id, offset);
    offset += photos.filter((p) => p.entryId === entry.id).length;
  }));

  return (
    <main className="journal">
      <Cover trip={trip} author={author} home={home} cover={cover} photoCount={photos.length} />
      <RouteSketch entries={trip.entries} />
      <section className="journal-days">
        {byDay.length === 0 && <p className="journal-empty hand">{t("trip_print.no_entries")}</p>}
        {byDay.map(([date, entries]) => (
          <section key={date} className="journal-day">
            <h3>
              <span className="journal-day-no">{t("trip_print.day", { day: day.number(date) })}</span>{" "}
              <span className="journal-day-date">{day.label(date)}</span>
            </h3>
            {entries.map((entry) => (
              <EntryBlock key={entry.id} entry={entry} photos={photos.filter((p) => p.entryId === entry.id)} index={offsets.get(entry.id) ?? 0} />
            ))}
          </section>
        ))}
      </section>
      {gallery.length > 0 && (
        <section className="journal-gallery-wrap">
          <h2 className="hand">{t("trip_print.gallery")}</h2>
          <div className="journal-gallery">
            {gallery.map((photo, i) => <Polaroid key={photo.id} src={photoSrc(photo)} caption={photo.caption} index={i + 1} />)}
          </div>
        </section>
      )}
      {videos > 0 && <p className="journal-empty">{plural("trip_print.videos_note", videos)}</p>}
      <footer className="journal-footer hand">
        {t("trip_print.footer", { date: new Date().toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" }) })}
      </footer>
    </main>
  );
};

// jedna strana A4: titulní část, trasa, přehled dnů ve zkratce a pás polaroidů;
// když se obsah nevejde, celý list se zmenší tak, aby se vešel (tiskne se vždy na jednu stranu)
const OnePageJournal: React.FC<JournalProps> = ({ trip, author, home, photos, cover }) => {
  const { t, plural } = useLanguage();
  const byDay = useDays(trip.entries);
  const day = useDayLabel(trip);
  const sheetRef = useRef<HTMLElement>(null);
  const contentRef = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  const strip = photos.filter((p) => p.id !== cover?.id).slice(0, PAGE_STRIP);
  const shownDays = byDay.slice(0, PAGE_DAYS);

  // přizpůsobení: poměr výšky listu a obsahu; mírná hystereze, aby se měřítko nepřepínalo tam a zpět
  useLayoutEffect(() => {
    const sheet = sheetRef.current;
    const content = contentRef.current;
    if (!sheet || !content || typeof ResizeObserver === "undefined") return;
    const fit = () => {
      const available = sheet.clientHeight;
      const natural = content.offsetHeight;
      if (!available || !natural) return;
      setScale((current) => {
        const next = Math.min(1, Math.floor((available / natural) * 1000) / 1000);
        return next < current || next > current + 0.03 ? next : current;
      });
    };
    fit();
    const observer = new ResizeObserver(fit);
    observer.observe(content);
    return () => observer.disconnect();
  }, []);

  return (
    <div className="journal-a4-frame" tabIndex={0} role="region" aria-label={t('trip_print.preview_label')}>
      <main className="journal journal-a4" ref={sheetRef}>
        <div className="a4-fit" ref={contentRef} style={{ transform: `scale(${scale})`, width: `${100 / scale}%` }}>
          <Cover trip={trip} author={author} home={home} cover={cover} photoCount={photos.length} />
          <div className={`a4-middle${routeSketch(trip.entries) ? "" : " no-route"}`}>
            <RouteSketch entries={trip.entries} />
            <section className="a4-days">
              {byDay.length === 0 && <p className="journal-empty hand">{t("trip_print.no_entries")}</p>}
              {shownDays.map(([date, entries]) => (
                <div key={date} className="a4-day">
                  <p className="a4-day-head">
                    <span className="journal-day-no">{t("trip_print.day", { day: day.number(date) })}</span>{" "}
                    <span className="journal-day-date">{day.label(date)}</span>
                  </p>
                  {entries.map((entry) => (
                    <p key={entry.id} className="a4-entry">
                      {entry.title && <strong className="hand">{entry.title}</strong>}
                      {entry.placeName && <span className="a4-place">{entry.placeName}</span>}
                      {entry.text && <span className="a4-text">{shorten(entry.text, PAGE_TEXT)}</span>}
                    </p>
                  ))}
                </div>
              ))}
              {byDay.length > PAGE_DAYS && (
                <p className="journal-empty">{plural("trip_print.more_days", byDay.length - PAGE_DAYS)}</p>
              )}
            </section>
          </div>
          {strip.length > 0 && (
            <div className={`a4-strip count-${strip.length}`}>
              {strip.map((photo, i) => <Polaroid key={photo.id} src={photoSrc(photo)} caption={photo.caption} index={i + 1} />)}
            </div>
          )}
          <footer className="journal-footer hand">Travel Log</footer>
        </div>
      </main>
    </div>
  );
};

// výběr fotek k tisku (jen na obrazovce, do tisku se nedostane)
const PhotoPicker: React.FC<{ photos: TripPhoto[]; excluded: Set<number>; onToggle: (id: number) => void }> = ({ photos, excluded, onToggle }) => {
  const { t } = useLanguage();
  return (
    <div className="print-picker">
      <p>{t("trip_print.pick_hint")}</p>
      <ul>
        {photos.map((photo) => {
          const on = !excluded.has(photo.id);
          return (
            <li key={photo.id}>
              <label className={on ? "on" : ""}>
                <input type="checkbox" checked={on} onChange={() => onToggle(photo.id)} aria-label={photo.caption ?? t("trip_print.photo")} />
                <img src={photoSrc(photo)} alt="" />
                {on && <span className="print-picker-check"><Check size={14} aria-hidden /></span>}
              </label>
            </li>
          );
        })}
      </ul>
    </div>
  );
};

// cestovní deník k tisku nebo uložení do PDF: na jednu A4, nebo celý; fotky k tisku jdou vybrat
const TripPrintView: React.FC<{ trip: Trip; author: string; home: string | null }> = ({ trip, author, home }) => {
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [layout, setLayout] = useState<Layout>("page");
  const [excluded, setExcluded] = useState<Set<number>>(new Set());
  const [picking, setPicking] = useState(false);
  const images = trip.photos.filter((p) => !p.video);
  const photos = images.filter((p) => !excluded.has(p.id));
  // titulní fotka: první fotka cesty, pokud zůstala vybraná, jinak první vybraná
  const preferred = coverPhoto(trip.photos);
  const cover = preferred && !excluded.has(preferred.id) ? preferred : photos[0] ?? null;
  const iso = trip.country.isoCode;

  useEffect(() => {
    const previous = document.title;
    document.title = `${t("trip_print.title")} – ${t(`countries.${iso}`)}`;
    return () => { document.title = previous; };
  }, [t, iso]);

  const toggle = (id: number) => setExcluded((current) => {
    const next = new Set(current);
    if (next.has(id)) next.delete(id); else next.add(id);
    return next;
  });

  const props = { trip, author, home, photos, cover };
  return (
    <div className={`print-page layout-${layout}`}>
      <div className="print-toolbar">
        <button type="button" className="btn btn-ghost" onClick={() => (canGoBack() ? navigate(-1) : navigate(`/trips/${trip.id}`))}>
          <ArrowLeft size={18} aria-hidden /> {t("trip_print.back")}
        </button>
        <div className="segmented print-layouts" role="group" aria-label={t("trip_print.layout")}>
          {(["page", "full"] as const).map((value) => (
            <button key={value} type="button" className={layout === value ? "active" : ""} aria-pressed={layout === value}
                    onClick={() => setLayout(value)}>
              {t(`trip_print.layout_${value}`)}
            </button>
          ))}
        </div>
        {images.length > 0 && (
          <button type="button" className={`btn btn-secondary${picking ? " active" : ""}`} aria-expanded={picking} onClick={() => setPicking((v) => !v)}>
            <Images size={18} aria-hidden /> {t("trip_print.pick", { count: photos.length, total: images.length })}
          </button>
        )}
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          <Printer size={18} aria-hidden /> {t("trip_print.print")}
        </button>
      </div>
      {picking && <PhotoPicker photos={images} excluded={excluded} onToggle={toggle} />}
      <p className="print-toolbar-hint">{t(layout === "page" ? "trip_print.hint_page" : "trip_print.hint")}</p>

      {layout === "page" ? <OnePageJournal {...props} /> : <FullJournal {...props} />}
    </div>
  );
};

// /trips/:id/print – vlastní cesta z kontextu, cizí (z Aktivity) se načte jako v detailu cesty
const TripPrintPage: React.FC = () => {
  const { id } = useParams();
  const tripId = Number(id);
  const { trips, loading } = useTrips();
  const { token, user } = useAuth();
  const { settings } = useSettings();
  const { t } = useLanguage();
  const own = trips.find((trip) => trip.id === tripId);
  const [foreign, setForeign] = useState<{ id: number; trip: Trip | null; author: string } | null>(null);

  useEffect(() => {
    if (loading || own) return;
    let ignore = false;
    socialApi.trip(token, tripId)
      .then((view) => { if (!ignore) setForeign({ id: tripId, trip: view.trip, author: view.owner.username }); })
      .catch(() => { if (!ignore) setForeign({ id: tripId, trip: null, author: "" }); });
    return () => { ignore = true; };
  }, [loading, own, tripId, token]);

  // domovská země je jen u vlastní cesty (cizí domov se neukazuje)
  // v deníku jen křestní jméno (první slovo celého jména), bez něj uživatelské jméno
  const firstName = (user?.fullName ?? "").trim().split(/\s+/)[0] || user?.username || "";
  if (own) return <TripPrintView trip={own} author={firstName} home={settings.homeCountry ?? null} />;
  if (loading || foreign?.id !== tripId) return <p className="print-status">{t("trip_detail.loading")}</p>;
  if (!foreign.trip) {
    return <p className="print-status">{t("trip_detail.not_found")} <Link to="/profile">{t("trip_print.back")}</Link></p>;
  }
  return <TripPrintView trip={foreign.trip} author={foreign.author} home={null} />;
};

export default TripPrintPage;
