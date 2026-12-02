import React, { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ArrowLeft, Printer } from "lucide-react";
import { useTrips, type Trip, type TripEntry, type TripPhoto } from "../context/TripContext";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { socialApi } from "../services/socialApi";
import { moodIcons } from "../data/moods";
import { transportIcons } from "../data/transport";
import { API_URL } from "../config/api";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { coverPhoto } from "../utils/media";
import { tripDays } from "../utils/format";
import { canGoBack } from "../utils/navigation";
import { routeSketch } from "../utils/tripPrint";
import "../styles/pagesStyles/TripPrintPage.scss";

const GALLERY_LIMIT = 12;
const ENTRY_PHOTOS = 4;

const photoSrc = (photo: TripPhoto) => `${API_URL}${photo.url}`;

// náčrt trasy podle míst v zápiscích: body v pořadí dnů spojené čarou (bez mapových podkladů, aby šel vytisknout)
const RouteSketch: React.FC<{ entries: TripEntry[] }> = ({ entries }) => {
  const { t } = useLanguage();
  const sketch = routeSketch(entries);
  if (!sketch) return null;
  return (
    <section className="print-section print-route">
      <h2>{t("trip_print.route")}</h2>
      <svg viewBox={`0 0 ${sketch.width} ${sketch.height}`} role="img" aria-label={t("trip_print.route")}>
        <polyline points={sketch.points.map((p) => `${p.x},${p.y}`).join(" ")} />
        {sketch.points.map((p, i) => (
          <g key={i}>
            <circle cx={p.x} cy={p.y} r={9} />
            <text x={p.x} y={p.y + 3.5} className="num">{i + 1}</text>
            {/* popisek v pravé polovině vlevo od bodu, aby nepřetekl okraj */}
            <text x={p.x > sketch.width / 2 ? p.x - 13 : p.x + 13} y={p.y - 11} className="label"
                  textAnchor={p.x > sketch.width / 2 ? "end" : "start"}>{p.label}</text>
          </g>
        ))}
      </svg>
    </section>
  );
};

const EntryBlock: React.FC<{ entry: TripEntry; photos: TripPhoto[] }> = ({ entry, photos }) => {
  const { t } = useLanguage();
  const MoodIcon = entry.mood ? moodIcons[entry.mood] : null;
  return (
    <article className="print-entry">
      <header>
        {entry.title && <h4>{entry.title}</h4>}
        <p className="print-entry-meta">
          {entry.placeName && <span>{entry.placeName}</span>}
          {MoodIcon && <span><MoodIcon size={14} aria-hidden /> {t(`moods.${entry.mood}`)}</span>}
        </p>
      </header>
      {entry.text && <p className="print-entry-text">{entry.text}</p>}
      {photos.length > 0 && (
        <ul className={`print-photos count-${Math.min(photos.length, ENTRY_PHOTOS)}`}>
          {photos.slice(0, ENTRY_PHOTOS).map((photo) => (
            <li key={photo.id}>
              <img src={photoSrc(photo)} alt={photo.caption ?? ""} />
              {photo.caption && <span>{photo.caption}</span>}
            </li>
          ))}
        </ul>
      )}
    </article>
  );
};

// cestovní deník jako dokument k tisku nebo uložení do PDF (tisk prohlížeče)
const TripPrintView: React.FC<{ trip: Trip; author: string }> = ({ trip, author }) => {
  const { t, plural, lang } = useLanguage();
  const navigate = useNavigate();
  const iso = trip.country.isoCode;
  const cover = coverPhoto(trip.photos);
  const days = tripDays(trip.arrivalDate, trip.departureDate);
  const images = trip.photos.filter((p) => !p.video);
  const videos = trip.photos.length - images.length;
  const TransportIcon = trip.transportMode ? transportIcons[trip.transportMode] : null;

  const byDay = useMemo(() => {
    const sorted = [...trip.entries].sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.id - b.id);
    const groups = new Map<string, TripEntry[]>();
    sorted.forEach((entry) => groups.set(entry.entryDate, [...(groups.get(entry.entryDate) ?? []), entry]));
    return [...groups.entries()];
  }, [trip.entries]);
  const places = new Set(trip.entries.map((e) => e.placeName).filter(Boolean)).size;
  const gallery = images.filter((p) => p.entryId === null).slice(0, GALLERY_LIMIT);

  const dateLong = (date: string) => new Date(date).toLocaleDateString(lang, { day: "numeric", month: "long", year: "numeric" });
  // „pátek 4. září“ -> „Pátek 4. září“ (velké jen první písmeno, ne měsíc)
  const dayLabel = (date: string) => {
    const label = new Date(date).toLocaleDateString(lang, { weekday: "long", day: "numeric", month: "long" });
    return label.charAt(0).toLocaleUpperCase(lang) + label.slice(1);
  };
  const dayNumber = (date: string) => tripDays(trip.arrivalDate, date);

  useEffect(() => {
    const previous = document.title;
    document.title = `${t("trip_print.title")} – ${t(`countries.${iso}`)}`;
    return () => { document.title = previous; };
  }, [t, iso]);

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

      <main className="print-sheet">
        <header className="print-cover" style={{ backgroundImage: `url(${cover ? photoSrc(cover) : countryImage(iso, "jpg")})` }}>
          <div className="print-cover-shade" />
          <div className="print-cover-text">
            <p className="print-kicker">{t("trip_print.title")}</p>
            <h1><img src={countryFlag(iso)} alt="" /> {t(`countries.${iso}`)}</h1>
            <p>{dateLong(trip.arrivalDate)} – {dateLong(trip.departureDate)}</p>
            <p className="print-author">
              {t("trip_print.author", { name: author })}
              {(trip.companions?.length ?? 0) > 0 && ` ${t("trip_print.with", { names: trip.companions!.map((c) => `@${c.username}`).join(", ") })}`}
            </p>
          </div>
        </header>

        <ul className="print-stats">
          <li><strong>{days}</strong><span>{plural("trip_print.days", days)}</span></li>
          <li><strong>{trip.entries.length}</strong><span>{plural("trip_print.entries", trip.entries.length)}</span></li>
          <li><strong>{images.length}</strong><span>{plural("trip_print.photos", images.length)}</span></li>
          <li><strong>{places}</strong><span>{plural("trip_print.places", places)}</span></li>
          {TransportIcon && <li><TransportIcon size={22} aria-hidden /><span>{t(`transport.${trip.transportMode}`)}</span></li>}
        </ul>

        {trip.note && <blockquote className="print-note">{trip.note}</blockquote>}

        <RouteSketch entries={trip.entries} />

        <section className="print-section">
          <h2>{t("trip_print.diary")}</h2>
          {byDay.length === 0 && <p className="print-empty">{t("trip_print.no_entries")}</p>}
          {byDay.map(([date, entries]) => (
            <section key={date} className="print-day">
              <h3><span>{t("trip_print.day", { day: dayNumber(date) })}</span> {dayLabel(date)}</h3>
              {entries.map((entry) => (
                <EntryBlock key={entry.id} entry={entry} photos={images.filter((p) => p.entryId === entry.id)} />
              ))}
            </section>
          ))}
        </section>

        {gallery.length > 0 && (
          <section className="print-section">
            <h2>{t("trip_print.gallery")}</h2>
            <ul className="print-gallery">
              {gallery.map((photo) => (
                <li key={photo.id}>
                  <img src={photoSrc(photo)} alt={photo.caption ?? ""} />
                  {photo.caption && <span>{photo.caption}</span>}
                </li>
              ))}
            </ul>
          </section>
        )}
        {videos > 0 && <p className="print-empty">{plural("trip_print.videos_note", videos)}</p>}

        <footer className="print-footer">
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

  if (own) return <TripPrintView trip={own} author={user?.fullName || user?.username || ""} />;
  if (loading || foreign?.id !== tripId) return <p className="print-status">{t("trip_detail.loading")}</p>;
  if (!foreign.trip) {
    return <p className="print-status">{t("trip_detail.not_found")} <Link to="/profile">{t("trip_print.back")}</Link></p>;
  }
  return <TripPrintView trip={foreign.trip} author={foreign.author} />;
};

export default TripPrintPage;
