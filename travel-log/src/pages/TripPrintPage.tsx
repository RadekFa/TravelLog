import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Plane, Printer } from "lucide-react";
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
import { routeSketch } from "../utils/tripPrint";
import "@fontsource/caveat/latin-500.css";
import "@fontsource/caveat/latin-ext-500.css";
import "../styles/pagesStyles/TripPrintPage.scss";

const GALLERY_LIMIT = 12;
const ENTRY_PHOTOS = 3;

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

// cestovní deník k tisku nebo uložení do PDF: papír s tečkami, polaroidy s páskou, palubní lístek a dny cesty
const TripPrintView: React.FC<{ trip: Trip; author: string; home: string | null }> = ({ trip, author, home }) => {
  const { t, plural, lang } = useLanguage();
  const navigate = useNavigate();
  const iso = trip.country.isoCode;
  const cover = coverPhoto(trip.photos);
  const days = tripDays(trip.arrivalDate, trip.departureDate);
  const images = trip.photos.filter((p) => !p.video);
  const videos = trip.photos.length - images.length;
  const TransportIcon = trip.transportMode ? transportIcons[trip.transportMode] : Plane;

  const byDay = useMemo(() => {
    const sorted = [...trip.entries].sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.id - b.id);
    const groups = new Map<string, TripEntry[]>();
    sorted.forEach((entry) => groups.set(entry.entryDate, [...(groups.get(entry.entryDate) ?? []), entry]));
    return [...groups.entries()];
  }, [trip.entries]);
  const gallery = images.filter((p) => p.entryId === null && p.id !== cover?.id).slice(0, GALLERY_LIMIT);

  const dateShort = (date: string) => new Date(date).toLocaleDateString(lang, { day: "numeric", month: "numeric", year: "numeric" });
  // „pátek 4. září“ -> „Pátek 4. září“ (velké jen první písmeno, ne měsíc)
  const dayLabel = (date: string) => {
    const label = new Date(date).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
    return label.charAt(0).toLocaleUpperCase(lang) + label.slice(1);
  };
  const dayNumber = (date: string) => tripDays(trip.arrivalDate, date);
  const companions = trip.companions ?? [];

  useEffect(() => {
    const previous = document.title;
    document.title = `${t("trip_print.title")} – ${t(`countries.${iso}`)}`;
    return () => { document.title = previous; };
  }, [t, iso]);

  // pořadí fotek napříč dny (střídání náklonu polaroidů)
  const photoOffsets = new Map<number, number>();
  let offset = 0;
  byDay.forEach(([, entries]) => entries.forEach((entry) => {
    photoOffsets.set(entry.id, offset);
    offset += images.filter((p) => p.entryId === entry.id).length;
  }));

  return (
    <div className="print-page">
      <div className="print-toolbar">
        <button type="button" className="btn btn-ghost" onClick={() => (canGoBack() ? navigate(-1) : navigate(`/trips/${trip.id}`))}>
          <ArrowLeft size={18} aria-hidden /> {t("trip_print.back")}
        </button>
        <span className="print-toolbar-hint">{t("trip_print.hint")}</span>
        <button type="button" className="btn btn-primary" onClick={() => window.print()}>
          <Printer size={18} aria-hidden /> {t("trip_print.print")}
        </button>
      </div>

      <main className="journal">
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

          {/* palubní lístek: odkud → kam, termín a čísla cesty */}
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
                <div><dt>{t("trip_print.diary_field")}</dt><dd>{trip.entries.length} {plural("trip_print.entries", trip.entries.length)} · {images.length} {plural("trip_print.photos", images.length)}</dd></div>
              </dl>
            </div>
            <div className="boarding-stub" aria-hidden>
              <span>{iso.toUpperCase()}</span>
              <i className="barcode" />
            </div>
          </div>

          {trip.note && <p className="journal-note hand">{trip.note}</p>}
        </header>

        <RouteSketch entries={trip.entries} />

        <section className="journal-days">
          {byDay.length === 0 && <p className="journal-empty hand">{t("trip_print.no_entries")}</p>}
          {byDay.map(([date, entries]) => (
            <section key={date} className="journal-day">
              <h3>
                <span className="journal-day-no">{t("trip_print.day", { day: dayNumber(date) })}</span>{" "}
                <span className="journal-day-date">{dayLabel(date)}</span>
              </h3>
              {entries.map((entry) => (
                <EntryBlock key={entry.id} entry={entry} photos={images.filter((p) => p.entryId === entry.id)}
                            index={photoOffsets.get(entry.id) ?? 0} />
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
  if (own) return <TripPrintView trip={own} author={user?.fullName || user?.username || ""} home={settings.homeCountry ?? null} />;
  if (loading || foreign?.id !== tripId) return <p className="print-status">{t("trip_detail.loading")}</p>;
  if (!foreign.trip) {
    return <p className="print-status">{t("trip_detail.not_found")} <Link to="/profile">{t("trip_print.back")}</Link></p>;
  }
  return <TripPrintView trip={foreign.trip} author={foreign.author} home={null} />;
};

export default TripPrintPage;
