import React, { useEffect, useMemo, useRef, useState } from 'react';
import { Link } from 'react-router-dom';
import { animate, AnimatePresence, motion, useMotionValue, useReducedMotion } from 'framer-motion';
import { ComposableMap, Geographies, Geography, useMapContext } from 'react-simple-maps';
import { Compass, House, MapPin, Route as RouteIcon, RotateCcw, Users } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import SectionTabs from '../components/SectionTabs';
import DartIcon from '../components/DartIcon';
import { useAuth } from '../context/AuthContext';
import { useTrips } from '../context/TripContext';
import { useSettings } from '../context/SettingsContext';
import { useWishlist } from '../context/WishlistContext';
import WishButton from '../components/WishButton';
import { startedTrips } from '../utils/tripStatus';
import { useLanguage } from '../context/LanguageContext';
import { WORLD_MAP_URL } from '../config/mapStyles';
import { countryCentroids } from '../data/countryCentroids';
import { countryFlag, countryImage } from '../utils/countryAssets';
import { distanceKm, zoomForArea } from '../utils/geo';
import { formatCompact } from '../utils/format';
import { API_URL } from '../config/api';
import '../styles/pagesStyles/NextTripPage.scss';

interface Country {
  isoCode: string;
  continent: string;
  population: number;
  areaKm2: number;
}

type Phase = 'idle' | 'spinning' | 'flying' | 'landed';

const CONTINENTS = ['EU', 'AS', 'AF', 'NA', 'SA', 'OC'];
const SPIN_MS = 1300;
const FLIGHT_S = 0.75;

// náhodný výběr ze seznamu
const pick = <T,>(items: T[]) => items[Math.floor(Math.random() * items.length)];

// střed výřezu mapy (viewBox 70 80 740 400) – sem se zasažený stát přiblíží
const VIEW_CENTER: [number, number] = [440, 280];

// herní plocha: mapa se po dopadu přiblíží k zasaženému státu (animuje se jen SVG transformace,
// ne poloha mapy v knihovně – změna polohy v každém snímku by zahltila React aktualizacemi)
const DartBoard: React.FC<{ target: Country | null; phase: Phase; reduceMotion: boolean; children: React.ReactNode }> =
  ({ target, phase, reduceMotion, children }) => {
  const { projection } = useMapContext();
  const tx = useMotionValue(0);
  const ty = useMotionValue(0);
  const k = useMotionValue(1);
  // šipka zůstává stejně velká, jen se posouvá spolu se zasaženým bodem
  const dartX = useMotionValue(0);
  const dartY = useMotionValue(0);
  const boardRef = useRef<SVGGElement>(null);
  const dartRef = useRef<SVGGElement>(null);

  // animované hodnoty se propisují přímo do atributu transform (souřadnice SVG, počátek v bodě 0,0)
  useEffect(() => {
    const apply = () => {
      boardRef.current?.setAttribute('transform', `translate(${tx.get()} ${ty.get()}) scale(${k.get()})`);
      dartRef.current?.setAttribute('transform', `translate(${dartX.get()} ${dartY.get()})`);
    };
    apply();
    const unsubscribe = [tx, ty, k, dartX, dartY].map((value) => value.on('change', apply));
    return () => unsubscribe.forEach((stop) => stop());
  }, [tx, ty, k, dartX, dartY]);

  const centroid = target ? countryCentroids[target.isoCode] : undefined;
  const point = centroid ? projection([centroid[1], centroid[0]]) : null;
  const landed = phase === 'landed';

  useEffect(() => {
    const zoom = landed && target ? zoomForArea(target.areaKm2) : 1;
    const toX = landed && point ? VIEW_CENTER[0] - point[0] * zoom : 0;
    const toY = landed && point ? VIEW_CENTER[1] - point[1] * zoom : 0;
    const options = { duration: reduceMotion ? 0 : 1.1, ease: [0.22, 1, 0.36, 1] as const };
    if (point && !landed) {
      dartX.set(point[0]);
      dartY.set(point[1]);
    }
    const controls = [animate(tx, toX, options), animate(ty, toY, options), animate(k, zoom, options)];
    if (point && landed) {
      controls.push(animate(dartX, toX + point[0] * zoom, options), animate(dartY, toY + point[1] * zoom, options));
    }
    return () => controls.forEach((c) => c.stop());
    // poloha bodu se odvozuje z cíle, stačí reagovat na změnu cíle a fáze
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [target, landed, reduceMotion]);

  return (
    <>
      <g ref={boardRef}>{children}</g>
      {point && (phase === 'flying' || landed) && (
        <g ref={dartRef} transform={`translate(${dartX.get()} ${dartY.get()})`}>
          {landed && !reduceMotion && [0, 0.25, 0.5].map((delay) => (
            <motion.circle key={delay} className="dart-ripple"
                           initial={{ r: 4, opacity: 0.9 }} animate={{ r: 34, opacity: 0 }}
                           transition={{ duration: 1.4, delay, repeat: Infinity, repeatDelay: 0.6 }} />
          ))}
          {/* šipka: hrot je v bodě [0, 0], přilétá zprava shora */}
          <motion.g initial={reduceMotion ? false : { x: 320, y: -380, rotate: -35, scale: 2.4, opacity: 0 }}
                    animate={{ x: 0, y: 0, rotate: 0, scale: 1, opacity: 1 }}
                    transition={{ duration: FLIGHT_S, ease: [0.55, 0, 0.9, 0.45] }}>
            <g className="dart">
              <path className="dart-shaft" d="M0 0 L22 -22" />
              <path className="dart-tip" d="M0 0 L5 -1.5 L1.5 -5 Z" />
              <path className="dart-flight" d="M17 -27 L27 -27 L22 -22 Z M27 -17 L27 -27 L22 -22 Z" />
            </g>
          </motion.g>
        </g>
      )}
    </>
  );
};

// Kam příště? – hod šipkou do mapy náhodně vybere stát pro další cestu
const NextTripPage: React.FC = () => {
  const { token } = useAuth();
  const { trips } = useTrips();
  const { settings } = useSettings();
  const { t, lang } = useLanguage();
  const reduceMotion = useReducedMotion();

  const [countries, setCountries] = useState<Country[]>([]);
  const [continent, setContinent] = useState('all');
  const [onlyNew, setOnlyNew] = useState(true);
  const [onlyWishlist, setOnlyWishlist] = useState(false);
  const { codes: wishCodes } = useWishlist();
  const [phase, setPhase] = useState<Phase>('idle');
  const [flash, setFlash] = useState<string | null>(null);
  const [target, setTarget] = useState<Country | null>(null);
  const [history, setHistory] = useState<string[]>([]);
  const timers = useRef<number[]>([]);

  useEffect(() => {
    fetch(`${API_URL}/api/countries`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => response.json())
      .then(setCountries)
      .catch((error) => console.error('Countries load failed:', error));
  }, [token]);

  // při odchodu ze stránky se zastaví rozběhnuté časovače
  useEffect(() => () => timers.current.forEach((id) => clearTimeout(id)), []);

  const visited = useMemo(() => new Set(startedTrips(trips).map((trip) => trip.country.isoCode)), [trips]);
  const pool = countries.filter((c) =>
    (continent === 'all' || c.continent === continent)
    && (!onlyNew || !visited.has(c.isoCode))
    && (!onlyWishlist || wishCodes.has(c.isoCode))
    && c.isoCode !== settings.homeCountry
    && countryCentroids[c.isoCode]);

  const later = (fn: () => void, ms: number) => { timers.current.push(window.setTimeout(fn, ms)); };

  const throwDart = () => {
    if (pool.length === 0 || phase === 'spinning' || phase === 'flying') return;
    const chosen = pick(pool);
    setTarget(null);

    // ruleta: mapa chvíli rychle přeblikává mezi možnými státy, pak šipka letí do vybraného
    setPhase('spinning');
    const spinUntil = Date.now() + (reduceMotion ? 0 : SPIN_MS);
    const spin = () => {
      if (Date.now() >= spinUntil) {
        setFlash(null);
        setTarget(chosen);
        setPhase('flying');
        later(() => {
          setPhase('landed');
          setHistory((h) => [chosen.isoCode, ...h.filter((code) => code !== chosen.isoCode)].slice(0, 6));
        }, reduceMotion ? 0 : FLIGHT_S * 1000 + 150);
        return;
      }
      setFlash(pick(pool).isoCode);
      later(spin, 90);
    };
    spin();
  };

  const targetCentroid = target ? countryCentroids[target.isoCode] : undefined;
  const home = settings.homeCountry;
  const homeDistance = target && home && countryCentroids[home] && targetCentroid
    ? Math.round(distanceKm(countryCentroids[home], targetCentroid)) : null;

  const fillFor = (iso: string | null) => {
    if (!iso) return 'var(--map-country-default)';
    if (target && iso === target.isoCode && phase === 'landed') return 'var(--map-country-visited)';
    if (iso === flash) return '#8fe0ff';
    if (iso === home) return 'var(--map-country-home)';
    if (wishCodes.has(iso) && !visited.has(iso)) return 'url(#next-wish-pattern)';
    return 'var(--map-country-default)';
  };

  const continentTabs = [{ key: 'all', label: t('explore_page.all') }, ...CONTINENTS.map((c) => ({ key: c, label: t(`continents.${c}`) }))];
  const busy = phase === 'spinning' || phase === 'flying';

  return (
    <div className="next-trip-page">
      <div className="page">
        <SectionTabs section="explore" />
        <PageHeader title={t('next_trip.title')} subtitle={t('next_trip.subtitle')} />

        <div className="next-trip-controls">
          <div className="segmented" role="tablist" aria-label={t('explore_page.continent_filter')}>
            {continentTabs.map((tab) => (
              <button key={tab.key} type="button" role="tab" aria-selected={continent === tab.key} disabled={busy}
                      className={continent === tab.key ? 'active' : ''} onClick={() => setContinent(tab.key)}>
                {tab.label}
              </button>
            ))}
          </div>
          <label className="next-trip-toggle">
            <span>{t('next_trip.only_new')}</span>
            <span className="switch">
              <input type="checkbox" checked={onlyNew} onChange={() => setOnlyNew(!onlyNew)} disabled={busy} />
              <span className="slider" />
            </span>
          </label>
          <label className="next-trip-toggle">
            <span>{t('next_trip.only_wishlist', { count: wishCodes.size })}</span>
            <span className="switch">
              <input type="checkbox" checked={onlyWishlist} onChange={() => setOnlyWishlist(!onlyWishlist)}
                     disabled={busy || wishCodes.size === 0} />
              <span className="slider" />
            </span>
          </label>
        </div>

        <section className={`card next-trip-board phase-${phase}`}>
          <ComposableMap viewBox="70 80 740 400" projectionConfig={{ scale: 160 }}>
            {/* státy ze seznamu přání jsou šrafované stejně jako na hlavní mapě */}
            <defs>
              <pattern id="next-wish-pattern" patternUnits="userSpaceOnUse" width="3" height="3" patternTransform="rotate(45)">
                <rect width="3" height="3" fill="var(--map-country-default)" />
                <rect width="1.3" height="3" fill="var(--map-country-visited)" />
              </pattern>
            </defs>
            <DartBoard target={target} phase={phase} reduceMotion={!!reduceMotion}>
              <Geographies geography={WORLD_MAP_URL}>
                {({ geographies }) => geographies.map((geo) => {
                  const style = { fill: fillFor(geo.properties.iso), stroke: 'var(--map-country-stroke)', strokeWidth: 0.8,
                    vectorEffect: 'non-scaling-stroke' as const, outline: 'none', transition: 'fill 0.15s ease' };
                  return <Geography key={geo.rsmKey} geography={geo} style={{ default: style, hover: style, pressed: style }} />;
                })}
              </Geographies>
            </DartBoard>
          </ComposableMap>

          <div className="next-trip-action">
            <button type="button" className="btn btn-primary btn-lg throw-button" onClick={throwDart} disabled={busy || pool.length === 0}>
              <DartIcon size={22} strokeWidth={2.2} /> {phase === 'landed' ? t('next_trip.throw_again') : t('next_trip.throw')}
            </button>
            <span className="next-trip-pool">
              {pool.length === 0 && countries.length > 0 ? t('next_trip.empty_pool') : t('next_trip.pool', { count: pool.length })}
            </span>
          </div>
        </section>

        <AnimatePresence>
          {phase === 'landed' && target && (
            <motion.section key={target.isoCode} className="card next-trip-result"
                            initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} exit={{ opacity: 0 }}
                            transition={{ duration: 0.5, ease: [0.22, 1, 0.36, 1] }}>
              <div className="next-trip-photo">
                <picture>
                  <source srcSet={countryImage(target.isoCode, 'avif')} type="image/avif" />
                  <img src={countryImage(target.isoCode, 'webp')} alt="" />
                </picture>
                <span className="chip chip-glass">{t('next_trip.verdict')}</span>
              </div>
              <div className="next-trip-info">
                <div className="next-trip-name">
                  <img src={countryFlag(target.isoCode)} alt="" />
                  <div>
                    <p>{t(`continents.${target.continent}`)}</p>
                    <h2>{t(`countries.${target.isoCode}`)}</h2>
                  </div>
                </div>
                <ul className="next-trip-facts">
                  <li><MapPin size={15} /> {t(`capitals.${target.isoCode}`)}</li>
                  <li><Users size={15} /> {formatCompact(target.population, lang)}</li>
                  {homeDistance !== null && <li><House size={15} /> {t('home.distance', { km: homeDistance.toLocaleString(lang) })}</li>}
                  {visited.has(target.isoCode) && <li><Compass size={15} /> {t('next_trip.already_visited')}</li>}
                </ul>
                <div className="next-trip-buttons">
                  <WishButton isoCode={target.isoCode} />
                  <Link to={`/country/${target.isoCode}`} className="btn btn-secondary">{t('next_trip.open_detail')}</Link>
                  <Link to={`/routes/new?country=${target.isoCode}`} className="btn btn-primary"><RouteIcon size={17} /> {t('next_trip.plan_route')}</Link>
                  <button type="button" className="btn btn-ghost" onClick={() => { setPhase('idle'); setTarget(null); }}>
                    <RotateCcw size={16} /> {t('map.reset')}
                  </button>
                </div>
              </div>
            </motion.section>
          )}
        </AnimatePresence>

        {history.length > 1 && (
          <div className="next-trip-history">
            <span>{t('next_trip.history')}</span>
            {history.slice(1).map((code) => (
              <Link key={code} to={`/country/${code}`} className="chip">
                <img src={countryFlag(code)} alt="" /> {t(`countries.${code}`)}
              </Link>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default NextTripPage;
