import { useParams, useNavigate } from "react-router-dom";
import { useEffect, useState, useMemo } from "react";
import {
  ChevronLeft, Clock, Sparkles, CalendarClock, House, Coins, Earth, Landmark, Languages, Maximize2, MapPin, Plus, Users, Grid3x3, Check,
} from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTrips } from "../context/TripContext";
import { useSettings } from "../context/SettingsContext";
import CountryCard from "../components/CountryCard";
import TripCard from "../components/TripCard";
import WeatherCard from "../components/WeatherCard";
import CountryLocationMap from "../components/CountryLocationMap";
import ScrollRow from "../components/ScrollRow";
import AddTripModal from "../components/AddTripModal";
import WishButton from "../components/WishButton";
import { useWishlist } from "../context/WishlistContext";
import { daysBetween, plannedTrips, startedTrips, todayIso } from "../utils/tripStatus";
import { countryFlag, countryImage } from "../utils/countryAssets";
import { countryCentroids } from "../data/countryCentroids";
import { capitalLocations } from "../data/capitalLocations";
import { distanceKm } from "../utils/geo";
import { formatCompact } from "../utils/format";
import { coverPhoto } from "../utils/media";
import { canGoBack } from "../utils/navigation";
import { API_URL } from '../config/api';
import "../styles/pagesStyles/CountryDetail.scss";

interface Country {
  isoCode: string;
  continent: string;
  population: number;
  areaKm2: number;
  currencyCode: string;
}

const NEARBY_COUNT = 12;

// posun časového pásma v minutách vůči UTC (např. "GMT+5:30" → 330)
const timeZoneOffset = (timeZone: string, date = new Date()): number => {
  const name = new Intl.DateTimeFormat('en-US', { timeZone, timeZoneName: 'shortOffset' })
    .formatToParts(date).find((part) => part.type === 'timeZoneName')?.value ?? 'GMT';
  const match = name.match(/GMT([+-])(\d{1,2})(?::(\d{2}))?/);
  if (!match) return 0;
  const minutes = Number(match[2]) * 60 + Number(match[3] ?? 0);
  return match[1] === '-' ? -minutes : minutes;
};

// místní čas v hlavním městě, obnovuje se každou minutu
const useLocalTime = (timeZone: string | undefined) => {
  const [now, setNow] = useState(() => new Date());
  useEffect(() => {
    const timer = setInterval(() => setNow(new Date()), 30_000);
    return () => clearInterval(timer);
  }, []);
  return timeZone ? now : null;
};

const CountryDetail = () => {
  const { code } = useParams();
  const navigate = useNavigate();
  const { t, lang, plural } = useLanguage();
  const { token } = useAuth();
  const { trips } = useTrips();
  const { settings } = useSettings();
  const { items: wishItems } = useWishlist();

  // načtená data si pamatují kód státu; při přechodu na jiný stát se do načtení ukáže kostra stránky
  const [data, setData] = useState<{ code: string; country: Country | null; all: Country[]; error: string | null } | null>(null);
  const [isModalOpen, setModalOpen] = useState(false);

  useEffect(() => {
    if (!code) return;
    const headers = { "Authorization": `Bearer ${token}` };
    let ignore = false;
    Promise.all([
      fetch(`${API_URL}/api/countries/${code}`, { headers }),
      fetch(`${API_URL}/api/countries`, { headers }),
    ])
      .then(async ([detailRes, allRes]) => {
        const result = detailRes.ok && allRes.ok
          ? { code, country: await detailRes.json(), all: await allRes.json(), error: null }
          : { code, country: null, all: [], error: t('detail_page.error_not_found') };
        if (!ignore) setData(result);
      })
      .catch((err) => {
        console.error("Fetch error:", err);
        if (!ignore) setData({ code, country: null, all: [], error: t('detail_page.error_connect') });
      });
    return () => { ignore = true; };
  }, [code, token, t]);

  const loading = data?.code !== code;
  const country = loading ? null : data?.country ?? null;
  const allCountries = useMemo(() => (loading ? [] : data?.all ?? []), [loading, data]);
  const error = loading ? null : data?.error ?? null;

  const location = code ? capitalLocations[code] : undefined;
  const now = useLocalTime(location?.tz);
  const visits = useMemo(
    () => trips.filter((trip) => trip.country.isoCode === code).sort((a, b) => b.arrivalDate.localeCompare(a.arrivalDate)),
    [trips, code]
  );
  const visitedCodes = useMemo(() => new Set(startedTrips(trips).map((trip) => trip.country.isoCode)), [trips]);
  // počet návštěv v hlavičce zahrnuje jen cesty, které už začaly; nejbližší naplánovaná má vlastní štítek
  const pastVisits = startedTrips(visits);
  const nextPlanned = plannedTrips(visits)[0];

  // nejbližší státy podle vzdálenosti středů
  const nearby = useMemo(() => {
    const origin = code ? countryCentroids[code] : undefined;
    if (!origin) return [];
    return allCountries
      .filter((c) => c.isoCode !== code && countryCentroids[c.isoCode])
      .map((c) => ({ country: c, distance: distanceKm(origin, countryCentroids[c.isoCode]) }))
      .sort((a, b) => a.distance - b.distance)
      .slice(0, NEARBY_COUNT);
  }, [allCountries, code]);

  if (loading) {
    return (
      <div className="country-detail-page">
        <div className="page"><div className="country-hero skeleton" /></div>
      </div>
    );
  }

  if (error || !country) {
    return (
      <div className="country-detail-page">
        <div className="page">
          <div className="card empty-state detail-error">
            <span className="empty-icon"><Earth size={28} /></span>
            <h3>{error || t('detail_page.error_not_found')}</h3>
            <button type="button" className="btn btn-secondary" onClick={() => navigate('/countries')}>{t('detail_page.back_to_list')}</button>
          </div>
        </div>
      </div>
    );
  }

  const iso = country.isoCode;
  // vzdálenost od domovské země (vzdušnou čarou mezi středy států)
  const isHome = settings.homeCountry === iso;
  const homeCentroid = settings.homeCountry ? countryCentroids[settings.homeCountry] : undefined;
  const homeDistance = homeCentroid && countryCentroids[iso] && settings.homeCountry !== iso
    ? Math.round(distanceKm(homeCentroid, countryCentroids[iso]))
    : null;
  const name = t(`countries.${iso}`);
  const capital = t(`capitals.${iso}`);

  // rozdíl místního času vůči uživateli
  let timeValue = '–';
  let timeHint: string | undefined;
  if (now && location) {
    timeValue = new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit', timeZone: location.tz }).format(now);
    const diffMinutes = timeZoneOffset(location.tz, now) + now.getTimezoneOffset();
    const diffHours = diffMinutes / 60;
    timeHint = diffMinutes === 0
      ? t('detail_page.same_time')
      : t('detail_page.time_diff', { diff: `${diffHours > 0 ? '+' : '−'}${Math.abs(diffHours).toLocaleString(lang)}` });
  }

  const density = country.areaKm2 > 0 ? country.population / country.areaKm2 : 0;
  const facts = [
    { key: 'population', icon: Users, tint: 'azure', label: t('detail_page.population'), value: formatCompact(country.population, lang), hint: country.population.toLocaleString(lang) },
    { key: 'area', icon: Maximize2, tint: 'soft', label: t('detail_page.area'), value: `${formatCompact(country.areaKm2, lang)} km²`, hint: `${country.areaKm2.toLocaleString(lang)} km²` },
    { key: 'density', icon: Grid3x3, tint: 'ocean', label: t('detail_page.density'), value: `${Math.round(density).toLocaleString(lang)}`, hint: t('detail_page.density_unit') },
    { key: 'capital', icon: Landmark, tint: 'navy', label: t('detail_page.capital'), value: capital },
    { key: 'language', icon: Languages, tint: 'azure', label: t('detail_page.language'), value: t(`languages.${iso}`) },
    { key: 'currency', icon: Coins, tint: 'ocean', label: t('detail_page.currency'), value: t(`currencies.${country.currencyCode}`), hint: country.currencyCode },
    { key: 'time', icon: Clock, tint: 'navy', label: t('detail_page.local_time'), value: timeValue, hint: timeHint },
    { key: 'continent', icon: Earth, tint: 'soft', label: t('detail_page.continent'), value: t(`continents.${country.continent}`) },
  ];

  return (
    <div className="country-detail-page">
      <div className="page">
        {/* úvodní fotka státu */}
        <section className="country-hero fade-in-up">
          <picture>
            <source srcSet={countryImage(iso, 'avif')} type="image/avif" />
            <source srcSet={countryImage(iso, 'webp')} type="image/webp" />
            <img className="country-hero-image" src={countryImage(iso, 'jpg')} alt="" />
          </picture>
          <div className="country-hero-shade" />

          <div className="country-hero-top">
            <button type="button" className="icon-btn icon-btn-glass" onClick={() => canGoBack() ? navigate(-1) : navigate('/countries')}
                    aria-label={t('detail_page.back_to_list')}>
              <ChevronLeft size={22} />
            </button>
            <div className="country-hero-actions">
              {/* domov se na seznam přání nedává */}
              {!isHome && <WishButton isoCode={iso} variant="glass" />}
              <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                <Plus size={18} strokeWidth={2.5} /> {t('main_page.add_trip')}
              </button>
            </div>
          </div>

          <div className="country-hero-bottom">
            <img className="country-hero-flag" src={countryFlag(iso)} alt={t('detail_page.flag')} />
            <div>
              <p className="country-hero-eyebrow">{t(`continents.${country.continent}`)}</p>
              <h1>{name}</h1>
              <div className="country-hero-meta">
                <span><MapPin size={15} /> {capital}</span>
                {isHome && <span className="chip chip-glass"><House size={13} /> {t('home.your_home')}</span>}
                {homeDistance !== null && <span className="country-hero-distance"><House size={15} /> {t('home.distance', { km: homeDistance.toLocaleString(lang) })}</span>}
                {wishItems.some((w) => w.countryCode === iso && w.fulfilled) && (
                  <span className="chip chip-glass"><Sparkles size={13} /> {t('wishlist.dream_come_true')}</span>
                )}
                {nextPlanned && (
                  <span className="chip chip-glass"><CalendarClock size={13} /> {plural('planned.chip_in_days', daysBetween(todayIso(), nextPlanned.arrivalDate))}</span>
                )}
                {pastVisits.length > 0
                  ? <span className="chip chip-glass visited-chip"><Check size={13} strokeWidth={3} /> {plural('detail_page.visited_times', pastVisits.length)}</span>
                  : !nextPlanned && !isHome && <span className="chip chip-glass">{t('detail_page.not_visited')}</span>}
              </div>
            </div>
          </div>
        </section>

        <div className="detail-columns">
          <div className="detail-main">
            <div className="section-title"><h2>{t('detail_page.facts_title')}</h2></div>
            <div className="fact-grid">
              {facts.map(({ key, icon: Icon, tint, label, value, hint }) => (
                <div key={key} className={`fact-tile card fact-${key}`}>
                  <span className={`fact-icon tone-${tint}`}><Icon size={18} /></span>
                  <span className="fact-label">{label}</span>
                  <strong className="fact-value">{value}</strong>
                  {hint && <span className="fact-hint">{hint}</span>}
                </div>
              ))}
            </div>

            <div className="section-title"><h2>{t('detail_page.map_title')}</h2></div>
            <div className="card location-card">
              <CountryLocationMap isoCode={iso} areaKm2={country.areaKm2}
                                  capital={location ? { lat: location.lat, lon: location.lon, name: capital } : undefined} />
            </div>
          </div>

          <aside className="detail-side">
            <div className="section-title"><h2>{t('detail_page.weather_title')}</h2></div>
            {location && <WeatherCard lat={location.lat} lon={location.lon} place={capital} />}
          </aside>
        </div>

        <div className="section-title">
          <h2>{t('detail_page.your_visits')}</h2>
          {visits.length > 0 && <span className="chip chip-accent">{plural('detail_page.visited_times', visits.length)}</span>}
        </div>
        {visits.length > 0 ? (
          <ScrollRow className="visits-row" itemCount={visits.length}>
            {visits.map((trip) => (
              <TripCard key={trip.id} to={`/trips/${trip.id}`} isoCode={iso} arrivalDate={trip.arrivalDate}
                        departureDate={trip.departureDate} photoCount={trip.photos.length} transportMode={trip.transportMode}
                        coverUrl={coverPhoto(trip.photos) ? `${API_URL}${coverPhoto(trip.photos)!.url}` : null} />
            ))}
          </ScrollRow>
        ) : (
          <div className="card visits-empty">
            <div>
              {/* domovská země „nechybí“ – výlety po ní se dají zapsat jako každá jiná cesta */}
              <h3>{t(isHome ? 'detail_page.home_title' : 'detail_page.not_visited_title', { name })}</h3>
              <p>{t(isHome ? 'detail_page.home_text' : 'detail_page.not_visited_text')}</p>
            </div>
            <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
              <Plus size={18} strokeWidth={2.5} /> {t('main_page.add_trip')}
            </button>
          </div>
        )}

        {nearby.length > 0 && (
          <>
            <div className="section-title"><h2>{t('detail_page.nearby_title')}</h2></div>
            <ScrollRow className="nearby-row" itemCount={nearby.length}>
              {nearby.map(({ country: c, distance }) => (
                <div key={c.isoCode} className="nearby-item">
                  <CountryCard isoCode={c.isoCode} population={c.population} visited={visitedCodes.has(c.isoCode)} />
                  <span className="nearby-distance">{t('detail_page.distance', { km: Math.round(distance).toLocaleString(lang) })}</span>
                </div>
              ))}
            </ScrollRow>
          </>
        )}
      </div>

      {isModalOpen && <AddTripModal isOpen={isModalOpen} onClose={() => setModalOpen(false)} initialCountry={iso} />}
    </div>
  );
};

export default CountryDetail;
