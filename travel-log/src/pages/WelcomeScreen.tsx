import React, { useState, useEffect, useRef, Suspense } from 'react';
import { WORLD_MAP_URL } from '../config/mapStyles';
import { useNavigate } from 'react-router-dom';
import { motion, useInView, useReducedMotion, useScroll, useTransform, animate } from 'framer-motion';
import { ComposableMap, Geographies, Geography } from 'react-simple-maps';
import {
  ArrowDown, Camera, CloudSun, Compass, Gamepad2, Globe2, Languages, Map as MapIcon, NotebookPen, Route, ShieldCheck, Sparkles, BookUser,
  Trophy, Users,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSelect from '../components/LanguageSelect';
import WeatherIcon from '../components/WeatherIcon';
import { countryFlag } from '../utils/countryAssets';
import { achievementIcons } from '../data/achievementIcons';
import '../styles/pagesStyles/WelcomeScreen.scss';
import { TOTAL_COUNTRIES } from '../services/countriesApi';

// formulář se načte až při potřebě (Formik a Yup nejsou ve startovacím balíčku)
const AuthForm = React.lazy(() => import('../components/AuthForm'));

// státy, které se v ukázce mapy postupně rozsvítí (typická cestovatelská historie)
const SHOWCASE_COUNTRIES = ['cz', 'de', 'at', 'it', 'fr', 'es', 'pt', 'hr', 'gr', 'gb', 'no', 'is', 'us', 'ca', 'mx', 'br', 'ar', 'pe',
  'ma', 'eg', 'za', 'ke', 'tr', 'ae', 'in', 'th', 'vn', 'jp', 'kr', 'id', 'au', 'nz'];

const fadeUp = {
  hidden: { opacity: 0, y: 30 },
  visible: { opacity: 1, y: 0, transition: { duration: 0.7, ease: [0.22, 1, 0.36, 1] as const } },
};

// číslo, které se po zobrazení plynule napočítá
const CountUp: React.FC<{ to: number; suffix?: string; lang: string }> = ({ to, suffix = '', lang }) => {
  const ref = useRef<HTMLSpanElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.6 });
  const reduce = useReducedMotion();

  useEffect(() => {
    const node = ref.current;
    if (!inView || !node) return;
    if (reduce) {
      node.textContent = `${to.toLocaleString(lang)}${suffix}`;
      return;
    }
    const controls = animate(0, to, {
      duration: 1.8,
      ease: [0.22, 1, 0.36, 1],
      onUpdate: (value) => { node.textContent = `${Math.round(value).toLocaleString(lang)}${suffix}`; },
    });
    return () => controls.stop();
  }, [inView, to, suffix, lang, reduce]);

  return <span ref={ref}>0{suffix}</span>;
};

// mapa, na které se po zobrazení postupně obarvují navštívené státy
const AnimatedWorldMap: React.FC = () => {
  const ref = useRef<HTMLDivElement>(null);
  const inView = useInView(ref, { once: true, amount: 0.3 });
  const reduce = useReducedMotion();
  const [lit, setLit] = useState(0);
  const visibleCount = reduce && inView ? SHOWCASE_COUNTRIES.length : lit;

  useEffect(() => {
    if (!inView || reduce) return;
    const timer = setInterval(() => {
      setLit((count) => {
        if (count >= SHOWCASE_COUNTRIES.length) {
          clearInterval(timer);
          return count;
        }
        return count + 1;
      });
    }, 110);
    return () => clearInterval(timer);
  }, [inView, reduce]);

  const visited = new Set(SHOWCASE_COUNTRIES.slice(0, visibleCount));

  return (
    <div className="welcome-map" ref={ref}>
      <ComposableMap viewBox="70 80 740 400" projectionConfig={{ scale: 160 }}>
        <Geographies geography={WORLD_MAP_URL}>
          {({ geographies }) => geographies.map((geo) => {
            const on = visited.has(geo.properties.iso);
            const style = { fill: on ? '#2bc3ff' : 'rgba(255,255,255,0.12)', stroke: 'rgba(4,41,64,0.6)', strokeWidth: 0.6, outline: 'none',
              transition: 'fill 0.6s ease' };
            return <Geography key={geo.rsmKey} geography={geo} style={{ default: style, hover: style, pressed: style }} />;
          })}
        </Geographies>
      </ComposableMap>
    </div>
  );
};

const WelcomeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { t, lang } = useLanguage();
  const [isLogin, setIsLogin] = useState(true);
  const reduce = useReducedMotion();

  // jemné přiblížení a ztmavení videa při posouvání stránky
  const [heroHeight] = useState(() => (typeof window === 'undefined' ? 800 : window.innerHeight));
  const { scrollY } = useScroll();
  const videoScale = useTransform(scrollY, [0, heroHeight], [1, reduce ? 1 : 1.15]);
  const heroOpacity = useTransform(scrollY, [0, heroHeight * 0.8], [1, reduce ? 1 : 0]);

  useEffect(() => {
    if (isAuthenticated) navigate('/map');
  }, [isAuthenticated, navigate]);

  const openAuth = (login: boolean) => {
    setIsLogin(login);
    document.getElementById('auth-section')?.scrollIntoView({ behavior: 'smooth' });
  };

  const heroWords = t('welcome.hero_title').split(' ');

  const bento = [
    { key: 'map', icon: MapIcon, tint: 'azure', wide: true },
    { key: 'weather', icon: CloudSun, tint: 'soft' },
    { key: 'achievements', icon: Trophy, tint: 'azure' },
    { key: 'diary', icon: NotebookPen, tint: 'ocean' },
    { key: 'social', icon: Users, tint: 'ocean' },
    { key: 'routes', icon: Route, tint: 'soft' },
    { key: 'quiz', icon: Gamepad2, tint: 'azure' },
    { key: 'journal', icon: Camera, tint: 'navy', wide: true },
    { key: 'passport', icon: BookUser, tint: 'navy', wide: true },
  ];

  // skutečná fakta o aplikaci místo vymyšlených recenzí
  const facts = [
    { icon: Globe2, value: TOTAL_COUNTRIES, key: 'countries' },
    { icon: Trophy, value: 54, key: 'achievements' },
    { icon: Languages, value: 4, key: 'languages' },
    { icon: ShieldCheck, value: 3, key: 'privacy' },
  ];

  const steps = [
    { title: t('welcome.step1_title'), desc: t('welcome.step1_desc') },
    { title: t('welcome.step2_title'), desc: t('welcome.step2_desc') },
    { title: t('welcome.step3_title'), desc: t('welcome.step3_desc') },
  ];

  const scrollTo = (id: string) => document.getElementById(id)?.scrollIntoView({ behavior: 'smooth' });

  return (
    <div className="welcome-page-container">
      {/* plovoucí skleněná navigace */}
      <motion.nav className="welcome-navbar" initial={{ y: -40, opacity: 0 }} animate={{ y: 0, opacity: 1 }}
                  transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
        <button type="button" className="nav-left" aria-label="Travel Log" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
          <img src="/logo.png" alt="" className="nav-logo-img" />
          <span className="nav-title">Travel Log</span>
        </button>
        <div className="nav-right">
          <LanguageSelect className="nav-language-select" aria-label={t('welcome.language_label')} />
          <button className="btn btn-ghost btn-sm nav-login" onClick={() => openAuth(true)}>{t('welcome.log_in')}</button>
          <button className="btn btn-primary btn-sm" onClick={() => openAuth(false)}>{t('welcome.get_started')}</button>
        </div>
      </motion.nav>

      {/* úvodní video s nadpisem */}
      <header className="hero-section">
        <motion.div className="hero-media" style={{ scale: videoScale }}>
          <video autoPlay muted loop playsInline poster="/video-placeholder.webp" className="background-video">
            <source src="/WelcomeVideo.webm" type="video/webm" />
            {t('welcome.video_unsupported')}
          </video>
        </motion.div>
        <div className="hero-shade" />

        <motion.div className="hero-content" style={{ opacity: heroOpacity }}>
          <motion.span className="hero-badge" variants={fadeUp} initial="hidden" animate="visible">
            <Sparkles size={14} /> {t('welcome.hero_badge')}
          </motion.span>
          <h1 className="hero-title" aria-label={t('welcome.hero_title')}>
            {heroWords.map((word, index) => (
              <motion.span key={index} aria-hidden="true" className="hero-word"
                           initial={{ opacity: 0, y: 40, filter: 'blur(8px)' }}
                           animate={{ opacity: 1, y: 0, filter: 'blur(0px)' }}
                           transition={{ duration: 0.8, delay: 0.15 + index * 0.08, ease: [0.22, 1, 0.36, 1] }}>
                {word}&nbsp;
              </motion.span>
            ))}
          </h1>
          <motion.p className="hero-subtitle" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                    transition={{ duration: 0.8, delay: 0.7 }}>
            {t('welcome.hero_subtitle')}
          </motion.p>
          <motion.div className="hero-actions" initial={{ opacity: 0, y: 20 }} animate={{ opacity: 1, y: 0 }}
                      transition={{ duration: 0.8, delay: 0.9 }}>
            <button className="btn btn-primary btn-lg" onClick={() => openAuth(false)}>{t('welcome.cta_start')}</button>
            <button className="btn btn-lg hero-secondary" onClick={() => openAuth(true)}>{t('welcome.log_in')}</button>
          </motion.div>
        </motion.div>

        {/* plovoucí ukázky z aplikace */}
        <div className="hero-floaters" aria-hidden="true">
          <motion.div className="floater floater-country" initial={{ opacity: 0, x: -40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.2, duration: 0.8 }}>
            <motion.div animate={reduce ? undefined : { y: [0, -10, 0] }} transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut' }}>
              <img src={countryFlag('jp')} alt="" />
              <span><strong>{t('welcome.float_new_country')}</strong>{t('countries.jp')}</span>
            </motion.div>
          </motion.div>
          <motion.div className="floater floater-level" initial={{ opacity: 0, x: 40 }} animate={{ opacity: 1, x: 0 }} transition={{ delay: 1.4, duration: 0.8 }}>
            <motion.div animate={reduce ? undefined : { y: [0, 12, 0] }} transition={{ duration: 6, repeat: Infinity, ease: 'easeInOut' }}>
              <span className="floater-level-badge">7</span>
              <span><strong>{t('welcome.float_level')}</strong>+250 XP</span>
            </motion.div>
          </motion.div>
          <motion.div className="floater floater-weather" initial={{ opacity: 0, y: 40 }} animate={{ opacity: 1, y: 0 }} transition={{ delay: 1.6, duration: 0.8 }}>
            <motion.div animate={reduce ? undefined : { y: [0, -8, 0] }} transition={{ duration: 7, repeat: Infinity, ease: 'easeInOut' }}>
              <WeatherIcon condition="partly" size={34} />
              <span><strong>24°</strong>{t('capitals.pt')}</span>
            </motion.div>
          </motion.div>
        </div>

        <motion.button type="button" className="scroll-hint" aria-label={t('welcome.scroll_hint')}
                       onClick={() => document.getElementById('welcome-map-section')?.scrollIntoView({ behavior: 'smooth' })}
                       animate={reduce ? undefined : { y: [0, 8, 0] }} transition={{ duration: 2, repeat: Infinity }}>
          <ArrowDown size={20} />
        </motion.button>
      </header>

      <main>
        {/* animovaná mapa s počítadly */}
        <section className="welcome-map-section" id="welcome-map-section">
          <motion.div className="welcome-section-header light" variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }}>
            <h2>{t('welcome.map_title')}</h2>
            <p>{t('welcome.map_subtitle')}</p>
          </motion.div>
          <AnimatedWorldMap />
          <div className="welcome-counters">
            <div><strong><CountUp to={SHOWCASE_COUNTRIES.length} lang={lang} /></strong><span>{t('welcome.counter_countries')}</span></div>
            <div><strong><CountUp to={6} lang={lang} /></strong><span>{t('welcome.counter_continents')}</span></div>
            <div><strong><CountUp to={148200} suffix=" km" lang={lang} /></strong><span>{t('welcome.counter_km')}</span></div>
          </div>
        </section>

        {/* funkce aplikace v mřížce */}
        <section className="welcome-section" id="welcome-features">
          <motion.div className="welcome-section-header" variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }}>
            <h2>{t('welcome.features_title')}</h2>
            <p>{t('welcome.features_subtitle')}</p>
          </motion.div>
          <div className="bento-grid">
            {bento.map(({ key, icon: Icon, tint, wide }, index) => (
              <motion.article key={key} className={`bento-card${wide ? ' wide' : ''} bento-${key}`}
                              initial={{ opacity: 0, y: 40 }} whileInView={{ opacity: 1, y: 0 }}
                              viewport={{ once: true, amount: 0.25 }}
                              transition={{ duration: 0.6, delay: (index % 3) * 0.1, ease: [0.22, 1, 0.36, 1] }}
                              whileHover={reduce ? undefined : { y: -6 }}>
                <span className={`bento-icon tone-${tint}`}><Icon size={22} /></span>
                <h3>{t(`welcome.bento_${key}_title`)}</h3>
                <p>{t(`welcome.bento_${key}_desc`)}</p>
                {key === 'achievements' && (
                  <div className="bento-medals" aria-hidden="true">
                    {['first_step', 'globetrotter', 'master_of_europe', 'shutterbug'].map((code) => (
                      <span key={code} dangerouslySetInnerHTML={{ __html: achievementIcons[code] }} />
                    ))}
                  </div>
                )}
                {key === 'weather' && (
                  <div className="bento-weather-chip" aria-hidden="true">
                    <WeatherIcon condition="clear" size={40} /><strong>27°</strong><span>{t('capitals.gr')}</span>
                  </div>
                )}
                {key === 'passport' && (
                  <div className="bento-stamps" aria-hidden="true">
                    {['jp', 'is', 'gr'].map((code, index) => (
                      <span key={code} className={`bento-stamp stamp-${index}`}>
                        <small>{t('passport.entry')}</small><strong>{t(`countries.${code}`)}</strong>
                      </span>
                    ))}
                  </div>
                )}
                {key === 'map' && (
                  <div className="bento-flags" aria-hidden="true">
                    {SHOWCASE_COUNTRIES.slice(0, 9).map((code) => <img key={code} src={countryFlag(code)} alt="" />)}
                  </div>
                )}
              </motion.article>
            ))}
          </div>
        </section>

        {/* jak to funguje */}
        <section className="welcome-section how-section" id="welcome-how">
          <div className="how-content-wrapper">
            <div className="steps-list">
              <motion.div className="welcome-section-header left" variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }}>
                <h2>{t('welcome.how_title')}</h2>
                <p>{t('welcome.how_subtitle')}</p>
              </motion.div>
              {steps.map((step, index) => (
                <motion.div key={index} className="feature-step-card"
                            initial={{ opacity: 0, x: -40 }} whileInView={{ opacity: 1, x: 0 }}
                            viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.6, delay: index * 0.15 }}>
                  <span className="step-number">{index + 1}</span>
                  <div className="step-text">
                    <h3>{step.title}</h3>
                    <p>{step.desc}</p>
                  </div>
                </motion.div>
              ))}
            </div>
            <motion.div className="mac-preview" initial={{ opacity: 0, scale: 0.92, rotate: -2 }}
                        whileInView={{ opacity: 1, scale: 1, rotate: 0 }} viewport={{ once: true, amount: 0.3 }}
                        transition={{ duration: 0.9, ease: [0.22, 1, 0.36, 1] }}>
              <div className="browser-frame">
                <div className="browser-bar" aria-hidden="true"><i /><i /><i /><span>travellog.app</span></div>
                <img src="/app-preview.webp" alt={t('welcome.preview_alt')} loading="lazy" />
              </div>
            </motion.div>
          </div>
        </section>

        {/* fakta o aplikaci */}
        <section className="welcome-section facts-section">
          <motion.div className="welcome-section-header" variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }}>
            <h2>{t('welcome.facts_title')}</h2>
            <p>{t('welcome.facts_subtitle')}</p>
          </motion.div>
          <div className="facts-grid">
            {facts.map(({ icon: Icon, value, key }, index) => (
              <motion.div key={key} className="fact-card"
                          initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }}
                          viewport={{ once: true, amount: 0.3 }} transition={{ duration: 0.6, delay: index * 0.1 }}>
                <span className="fact-icon"><Icon size={20} /></span>
                <strong><CountUp to={value} lang={lang} /></strong>
                <h3>{t(`welcome.fact_${key}_title`)}</h3>
                <p>{t(`welcome.fact_${key}_desc`)}</p>
              </motion.div>
            ))}
          </div>
        </section>

        {/* přihlášení a registrace */}
        <section className="auth-section" id="auth-section">
          <motion.div className="welcome-section-header" variants={fadeUp} initial="hidden" whileInView="visible" viewport={{ once: true, amount: 0.4 }}>
            <h2>{t('welcome.auth_title')}</h2>
            <p>{t('welcome.auth_subtitle')}</p>
          </motion.div>
          <motion.div className="auth-wrapper" initial={{ opacity: 0, y: 40, scale: 0.97 }} whileInView={{ opacity: 1, y: 0, scale: 1 }}
                      viewport={{ once: true, amount: 0.2 }} transition={{ duration: 0.7, ease: [0.22, 1, 0.36, 1] }}>
            <Suspense fallback={<div className="auth-loading">{t('welcome.loading_form')}</div>}>
              <AuthForm isLogin={isLogin} toggleAuth={() => setIsLogin(!isLogin)} />
            </Suspense>
          </motion.div>
        </section>

      </main>

      <footer className="welcome-footer">
        <div className="footer-container">
          <div className="footer-column brand-info">
            <div className="footer-logo">
              <img src="/logo.png" alt="" />
              <h3>Travel Log</h3>
            </div>
            <p>{t('welcome.footer_tagline')}</p>
          </div>
          <div className="footer-column">
            <h4>{t('welcome.footer_explore')}</h4>
            <ul className="footer-links">
              <li><button type="button" onClick={() => scrollTo('welcome-map-section')}>{t('welcome.footer_link_map')}</button></li>
              <li><button type="button" onClick={() => scrollTo('welcome-features')}>{t('welcome.footer_link_features')}</button></li>
              <li><button type="button" onClick={() => scrollTo('welcome-how')}>{t('welcome.footer_link_how')}</button></li>
              <li><button type="button" onClick={() => openAuth(true)}>{t('welcome.log_in')}</button></li>
            </ul>
          </div>
          <div className="footer-column">
            <h4>{t('welcome.footer_about')}</h4>
            <p className="footer-about">{t('welcome.footer_about_text')}</p>
            <p className="footer-about">{t('welcome.footer_sources')}</p>
          </div>
        </div>
        <div className="footer-bottom">
          <Compass size={14} /> <p>{t('welcome.copyright')}</p>
        </div>
      </footer>
    </div>
  );
};

export default WelcomeScreen;
