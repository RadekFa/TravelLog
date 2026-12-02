import React, { useCallback, useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import { Calendar, Camera, ChevronLeft, ChevronRight, Globe2, Heart, Home, MessageCircle, NotebookPen,
  Plane, Share2, Sparkles, Trophy, Video, X } from "lucide-react";
import PersonAvatar from "../components/PersonAvatar";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useSettings } from "../context/SettingsContext";
import { WORLD_MAP_URL } from "../config/mapStyles";
import { API_URL } from "../config/api";
import { moodIcons, type Mood } from "../data/moods";
import { transportIcons } from "../data/transport";
import type { TransportMode } from "../context/TripContext";
import { recapApi, RecapError, RECAP_NOTE_MAX, type Recap } from "../services/recapApi";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { farthestFromHome, recapSlides, type RecapSlideId } from "../utils/recap";
import { canGoBack } from "../utils/navigation";
import { formatDateRange } from "../utils/format";
import "../styles/pagesStyles/RecapPage.scss";


const BigNumber: React.FC<{ value: number; label: string }> = ({ value, label }) => {
  const { lang } = useLanguage();
  return (
    <p className="recap-big">
      <strong>{value.toLocaleString(lang)}</strong>
      <span>{label}</span>
    </p>
  );
};

// sdílení shrnutí do Aktivity s popiskem; sdílené jde upravit nebo zrušit
const RecapShare: React.FC<{ recap: Recap; onChange: (recap: Recap) => void }> = ({ recap, onChange }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const [note, setNote] = useState(recap.shareNote ?? "");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(false);

  const run = async (action: () => Promise<Recap>) => {
    setBusy(true);
    setError(false);
    try {
      onChange(await action());
    } catch {
      setError(true);
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="recap-share">
      <label htmlFor="recap-note">{t("recap.share_note")}</label>
      <textarea id="recap-note" rows={2} maxLength={RECAP_NOTE_MAX} value={note} placeholder={t("recap.share_placeholder")}
                onChange={(e) => setNote(e.target.value)} />
      <div className="recap-share-actions">
        {recap.sharedAt && (
          <button type="button" className="btn btn-sm recap-btn-ghost" disabled={busy}
                  onClick={() => run(() => recapApi.unshare(token, recap.year))}>
            {t("recap.unshare")}
          </button>
        )}
        <button type="button" className="btn btn-sm recap-btn" disabled={busy}
                onClick={() => run(() => recapApi.share(token, recap.year, note))}>
          <Share2 size={15} aria-hidden /> {t(recap.sharedAt ? "recap.share_update" : "recap.share")}
        </button>
      </div>
      {recap.sharedAt && <p className="recap-share-state" role="status">{t("recap.shared")}</p>}
      {error && <p className="recap-share-error" role="alert">{t("recap.share_failed")}</p>}
    </div>
  );
};

const YearPicker: React.FC<{ recap: Recap }> = ({ recap }) => {
  const { t } = useLanguage();
  if (!recap.mine || recap.availableYears.length < 2) return null;
  return (
    <nav className="recap-years" aria-label={t("recap.years")}>
      {recap.availableYears.map((y) => (
        <Link key={y} to={`/recap/${y}`} className={y === recap.year ? "active" : ""} aria-current={y === recap.year ? "page" : undefined}>{y}</Link>
      ))}
    </nav>
  );
};

const Slide: React.FC<{ id: RecapSlideId; recap: Recap; onChange: (recap: Recap) => void }> = ({ id, recap, onChange }) => {
  const { t, plural, lang } = useLanguage();
  const { settings } = useSettings();
  const name = (iso: string) => t(`countries.${iso}`);
  const visited = new Set(recap.countries);
  const fresh = new Set(recap.newCountries);

  switch (id) {
    case "intro":
      return (
        <div className="recap-slide recap-intro">
          <PersonAvatar person={recap.user} size={64} className="recap-avatar" />
          <p className="recap-kicker">{t(recap.mine ? "recap.intro_mine" : "recap.intro_theirs", { name: recap.user.username })}</p>
          <h1 className="recap-year">{recap.year}</h1>
          <p className="recap-lead">{t("recap.title")}</p>
          <p className="recap-sub">{plural("recap.intro_trips", recap.trips)}</p>
        </div>
      );
    case "countries":
      return (
        <div className="recap-slide">
          <p className="recap-kicker"><Globe2 size={16} aria-hidden /> {t("recap.countries_kicker")}</p>
          <BigNumber value={recap.countries.length} label={plural("recap.countries", recap.countries.length)} />
          <ul className="recap-flags">
            {recap.countries.map((iso, i) => (
              <li key={iso} style={{ animationDelay: `${0.2 + i * 0.08}s` }} className={fresh.has(iso) ? "fresh" : ""}>
                <img src={countryFlag(iso)} alt="" />
                <span>{name(iso)}</span>
              </li>
            ))}
          </ul>
          {recap.newCountries.length > 0 && (
            <p className="recap-note"><Sparkles size={15} aria-hidden /> {plural("recap.new_countries", recap.newCountries.length)}</p>
          )}
        </div>
      );
    case "days": {
      const share = recap.daysInYear ? Math.round((recap.daysAbroad / recap.daysInYear) * 100) : 0;
      const month = recap.topMonth
        ? new Intl.DateTimeFormat(lang, { month: "long" }).format(new Date(recap.year, recap.topMonth - 1, 1))
        : null;
      return (
        <div className="recap-slide">
          <p className="recap-kicker"><Calendar size={16} aria-hidden /> {t("recap.days_kicker")}</p>
          <div className="recap-ring" style={{ "--share": Math.max(share, 2) } as React.CSSProperties}>
            <strong>{recap.daysAbroad}</strong>
            <span>{plural("recap.days", recap.daysAbroad)}</span>
          </div>
          <p className="recap-lead">{t("recap.days_share", { percent: share })}</p>
          {month && <p className="recap-sub">{t("recap.top_month", { month, days: `${recap.topMonthDays} ${plural("recap.days", recap.topMonthDays)}` })}</p>}
        </div>
      );
    }
    case "map":
      return (
        <div className="recap-slide">
          <p className="recap-kicker"><Plane size={16} aria-hidden /> {t("recap.map_kicker")}</p>
          <div className="recap-map" aria-hidden>
            <ComposableMap viewBox="70 80 740 400" projectionConfig={{ scale: 160 }}>
              <Geographies geography={WORLD_MAP_URL}>
                {({ geographies }) => geographies.map((geo) => {
                  const iso = geo.properties.iso as string | null;
                  const fill = iso && fresh.has(iso) ? "var(--recap-gold)" : iso && visited.has(iso) ? "var(--recap-accent)" : "var(--recap-land)";
                  const style = { fill, stroke: "var(--recap-stroke)", strokeWidth: 0.4, outline: "none" };
                  return <Geography key={geo.rsmKey} geography={geo} style={{ default: style, hover: style, pressed: style }} />;
                })}
              </Geographies>
            </ComposableMap>
          </div>
          <ul className="recap-continents">
            {recap.continents.map((code) => <li key={code}>{t(`continents.${code}`)}</li>)}
          </ul>
          <p className="recap-sub">{plural("recap.continents", recap.continents.length)}</p>
          {recap.newCountries.length > 0 && (
            <p className="recap-legend">
              <i className="swatch new" /> {t("recap.map_new")}
              {recap.countries.length > recap.newCountries.length && <><i className="swatch seen" /> {t("recap.map_seen")}</>}
            </p>
          )}
        </div>
      );
    case "longest": {
      const trip = recap.longestTrip!;
      const far = recap.mine ? farthestFromHome(settings.homeCountry, recap.countries) : null;
      return (
        <div className="recap-slide recap-photo-slide" style={{ backgroundImage: `url(${countryImage(trip.countryCode, "jpg")})` }}>
          <div className="recap-photo-shade" />
          <p className="recap-kicker"><Trophy size={16} aria-hidden /> {t("recap.longest_kicker")}</p>
          <h2 className="recap-country"><img src={countryFlag(trip.countryCode)} alt="" /> {name(trip.countryCode)}</h2>
          <p className="recap-lead">{trip.days} {plural("recap.days", trip.days)} · {formatDateRange(trip.arrivalDate, trip.departureDate, lang)}</p>
          {far && far.iso !== trip.countryCode && (
            <p className="recap-chip"><Home size={15} aria-hidden /> {t("recap.farthest", { country: name(far.iso), km: far.km.toLocaleString(lang) })}</p>
          )}
          {far && far.iso === trip.countryCode && (
            <p className="recap-chip"><Home size={15} aria-hidden /> {t("recap.farthest_same", { km: far.km.toLocaleString(lang) })}</p>
          )}
          <Link to={`/trips/${trip.id}`} className="recap-link">{t("recap.open_trip")} <ChevronRight size={15} aria-hidden /></Link>
        </div>
      );
    }
    case "memories": {
      const MoodIcon = recap.topMood ? moodIcons[recap.topMood as Mood] : null;
      return (
        <div className="recap-slide">
          <p className="recap-kicker"><Camera size={16} aria-hidden /> {t("recap.memories_kicker")}</p>
          {recap.photoUrls.length > 0 && (
            <ul className={`recap-collage count-${Math.min(recap.photoUrls.length, 6)}`}>
              {recap.photoUrls.slice(0, 6).map((url, i) => (
                <li key={url} style={{ animationDelay: `${0.15 + i * 0.1}s` }}><img src={`${API_URL}${url}`} alt="" /></li>
              ))}
            </ul>
          )}
          <ul className="recap-stats">
            {recap.photos > 0 && <li><Camera size={16} aria-hidden /> {plural("recap.photos", recap.photos)}</li>}
            {recap.videos > 0 && <li><Video size={16} aria-hidden /> {plural("recap.videos", recap.videos)}</li>}
            {recap.entries > 0 && <li><NotebookPen size={16} aria-hidden /> {plural("recap.entries", recap.entries)}</li>}
          </ul>
          {MoodIcon && <p className="recap-chip"><MoodIcon size={16} aria-hidden /> {t("recap.top_mood", { mood: t(`moods.${recap.topMood}`) })}</p>}
        </div>
      );
    }
    case "social":
      return (
        <div className="recap-slide">
          <p className="recap-kicker"><Heart size={16} aria-hidden /> {t("recap.social_kicker")}</p>
          <div className="recap-duo">
            <BigNumber value={recap.likes} label={plural("recap.likes", recap.likes)} />
            <BigNumber value={recap.comments} label={plural("recap.comments", recap.comments)} />
          </div>
          {recap.mostLikedTrip && (
            <p className="recap-chip">
              <img src={countryFlag(recap.mostLikedTrip.countryCode)} alt="" />
              {t("recap.most_liked", { country: name(recap.mostLikedTrip.countryCode), likes: `${recap.mostLikedTrip.likes} ${plural("recap.likes", recap.mostLikedTrip.likes)}` })}
            </p>
          )}
          <p className="recap-sub"><MessageCircle size={15} aria-hidden /> {t(recap.mine ? "recap.social_mine" : "recap.social_theirs")}</p>
        </div>
      );
    case "transport":
      return (
        <div className="recap-slide">
          <p className="recap-kicker"><Plane size={16} aria-hidden /> {t("recap.transport_kicker")}</p>
          <ul className="recap-transport">
            {Object.entries(recap.transport).sort((a, b) => b[1] - a[1]).map(([mode, count], i) => {
              const Icon = transportIcons[mode as TransportMode] ?? Plane;
              return (
                <li key={mode} style={{ animationDelay: `${0.15 + i * 0.1}s` }}>
                  <span className="recap-transport-icon"><Icon size={26} aria-hidden /></span>
                  <strong>{count}×</strong>
                  <span>{t(`transport.${mode}`)}</span>
                </li>
              );
            })}
          </ul>
        </div>
      );
    case "outro":
      return (
        <div className="recap-slide recap-outro">
          <p className="recap-kicker">{t("recap.outro_kicker", { year: recap.year })}</p>
          <div className="recap-summary">
            <div><strong>{recap.countries.length}</strong><span>{plural("recap.countries", recap.countries.length)}</span></div>
            <div><strong>{recap.daysAbroad}</strong><span>{plural("recap.days", recap.daysAbroad)}</span></div>
            <div><strong>{recap.continents.length}</strong><span>{plural("recap.continents_short", recap.continents.length)}</span></div>
          </div>
          <ul className="recap-mini-flags">{recap.countries.map((iso) => <li key={iso}><img src={countryFlag(iso)} alt={name(iso)} title={name(iso)} /></li>)}</ul>
          {recap.mine ? <RecapShare recap={recap} onChange={onChange} />
            : recap.shareNote && <p className="recap-quote">„{recap.shareNote}“</p>}
          {!recap.mine && <Link to={`/users/${recap.user.id}`} className="recap-link">{t("recap.open_profile", { name: recap.user.username })} <ChevronRight size={15} aria-hidden /></Link>}
          <YearPicker recap={recap} />
        </div>
      );
  }
};

// Rok v cestování jako palubní vstupenka: vlevo (na mobilu nahoře) ústřižek s rokem a cestujícím,
// vpravo kapitola; dole trasa letu od odletu po přílet – kapitoly se přepínají šipkami, klávesami nebo klepnutím na zastávku
const RecapPass: React.FC<{ recap: Recap; onChange: (recap: Recap) => void; onClose: () => void }> = ({ recap, onChange, onClose }) => {
  const { t } = useLanguage();
  const slides = useMemo(() => recapSlides(recap), [recap]);
  const [index, setIndex] = useState(0);
  const last = slides.length - 1;
  const go = useCallback((next: number) => setIndex(Math.max(0, Math.min(last, next))), [last]);
  const chapter = (i: number) => t(`recap.chapter_${slides[i]}`);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.target instanceof Element && e.target.closest("textarea, input")) return;
      if (e.key === "ArrowRight") go(index + 1);
      else if (e.key === "ArrowLeft") go(index - 1);
      else if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKey);
    return () => window.removeEventListener("keydown", onKey);
  }, [index, go, onClose]);

  return (
    <section className="recap-pass" aria-roledescription={t("recap.story")} aria-label={t("recap.title")}>
      <aside className="recap-stub">
        <p className="recap-stub-brand">TravelLog · {t("recap.title")}</p>
        <strong className="recap-stub-year">{recap.year}</strong>
        <dl className="recap-stub-info">
          <div><dt>{t("recap.passenger")}</dt><dd>@{recap.user.username}</dd></div>
          <div><dt>{t("recap.chapter")}</dt><dd>{String(index + 1).padStart(2, "0")} / {String(slides.length).padStart(2, "0")}</dd></div>
          <div className="recap-stub-now"><dt>{t("recap.now")}</dt><dd>{chapter(index)}</dd></div>
        </dl>
        <span className="recap-stub-barcode" aria-hidden />
        <button type="button" className="recap-icon-btn recap-close" onClick={onClose} aria-label={t("recap.close")}><X size={20} /></button>
      </aside>

      <div className="recap-main">
        <div className="recap-stage" key={slides[index]} aria-live="polite">
          <Slide id={slides[index]} recap={recap} onChange={onChange} />
        </div>

        <nav className="recap-route" aria-label={t("recap.chapters")}>
          <button type="button" className="recap-icon-btn" onClick={() => go(index - 1)} disabled={index === 0} aria-label={t("recap.prev")}>
            <ChevronLeft size={20} />
          </button>
          <ol className="recap-stops" style={{ "--progress": last > 0 ? index / last : 0 } as React.CSSProperties}>
            {slides.map((id, i) => (
              <li key={id} className={i < index ? "passed" : i === index ? "current" : ""}>
                <button type="button" onClick={() => go(i)} aria-label={chapter(i)} aria-current={i === index ? "step" : undefined}
                        title={chapter(i)}>
                  {i === index ? <Plane size={14} aria-hidden /> : <span aria-hidden />}
                </button>
              </li>
            ))}
          </ol>
          <button type="button" className="recap-icon-btn" onClick={() => go(index + 1)} disabled={index === last} aria-label={t("recap.next")}>
            <ChevronRight size={20} />
          </button>
        </nav>
      </div>
    </section>
  );
};

type Load = { status: "loading" } | { status: "missing" } | { status: "error" } | { status: "ready"; recap: Recap };

const RecapView: React.FC<{ userId: number | null; year: number; explicitYear: boolean }> = ({ userId, year, explicitYear }) => {
  const { token } = useAuth();
  const { t } = useLanguage();
  const navigate = useNavigate();
  const [state, setState] = useState<Load>({ status: "loading" });

  useEffect(() => {
    let ignore = false;
    (userId === null ? recapApi.mine(token, year) : recapApi.ofUser(token, userId, year))
      .then((recap) => {
        if (ignore) return;
        // bez zvoleného roku a bez letošních cest se ukáže poslední rok s cestami
        if (!explicitYear && recap.trips === 0 && recap.availableYears.length > 0) {
          navigate(`/recap/${recap.availableYears[0]}`, { replace: true });
          return;
        }
        setState({ status: "ready", recap });
      })
      .catch((err) => { if (!ignore) setState({ status: err instanceof RecapError && err.status === 404 ? "missing" : "error" }); });
    return () => { ignore = true; };
  }, [token, userId, year, explicitYear, navigate]);

  const close = useCallback(() => {
    if (canGoBack()) navigate(-1);
    else navigate(userId === null ? "/profile" : `/users/${userId}`);
  }, [navigate, userId]);

  if (state.status === "loading") return <p className="recap-message">{t("recap.loading")}</p>;
  if (state.status !== "ready") {
    return (
      <div className="recap-message">
        <p>{t(state.status === "missing" ? "recap.missing" : "recap.load_failed")}</p>
        <button type="button" className="btn btn-sm recap-btn" onClick={close}>{t("recap.close")}</button>
      </div>
    );
  }
  const { recap } = state;
  if (recap.trips === 0) {
    return (
      <div className="recap-message">
        <h1 className="recap-year">{recap.year}</h1>
        <p>{t("recap.empty", { year: recap.year })}</p>
        <Link to="/map" className="btn btn-sm recap-btn">{t("recap.empty_cta")}</Link>
        <button type="button" className="btn btn-sm recap-btn-ghost" onClick={close}>{t("recap.close")}</button>
      </div>
    );
  }
  return <RecapPass recap={recap} onChange={(next) => setState({ status: "ready", recap: next })} onClose={close} />;
};

// Rok v cestování: /recap (letošní nebo poslední rok s cestami), /recap/:year, /users/:userId/recap/:year (sdílené cizí)
const RecapPage: React.FC = () => {
  const params = useParams();
  const year = params.year ? Number(params.year) : new Date().getFullYear();
  const userId = params.userId ? Number(params.userId) : null;
  return (
    <div className="recap-page">
      <RecapView key={`${userId}-${year}`} userId={userId} year={year} explicitYear={Boolean(params.year)} />
    </div>
  );
};

export default RecapPage;
