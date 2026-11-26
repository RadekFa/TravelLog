import React, { useState, useEffect, Suspense } from 'react'; // PŘIDÁN Suspense
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { useLanguage } from '../context/LanguageContext';
import LanguageSelect from '../components/LanguageSelect';
// ODSTRANĚN KLASICKÝ IMPORT: import AuthForm from '../components/AuthForm';
import { motion } from 'framer-motion';
import '../styles/pagesStyles/WelcomeScreen.scss';
import { Map, BarChart3, BookOpen, MapPin, Mail, Phone, Star, StarHalf } from 'lucide-react';
import { FaFacebook, FaInstagram, FaYoutube, FaXTwitter } from 'react-icons/fa6';

// PŘIDÁNO: Líné načítání formuláře (vyčlení Formik a Yup ze startovacího balíčku)
const AuthForm = React.lazy(() => import('../components/AuthForm'));

const WelcomeScreen: React.FC = () => {
  const navigate = useNavigate();
  const { isAuthenticated } = useAuth();
  const { t } = useLanguage();
  const [isLogin, setIsLogin] = useState(true);

  useEffect(() => {
    if (isAuthenticated) {
      navigate('/map');
    }
  }, [isAuthenticated, navigate]);

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  return (
    <div className="welcome-page-container">

      {/* --- NAVBAR --- */}
      <nav className="welcome-navbar">
        <div className="nav-left" onClick={scrollToTop}>
          <img src="/logo.png" alt="TravelLog" className="nav-logo-img" />
          <h1 className="nav-title">Travel Log</h1>
        </div>

        <div className="nav-right">
          <LanguageSelect className="nav-language-select" aria-label={t('welcome.language_label')} />
          <button
            className="get-started-btn"
            onClick={() => {
              setIsLogin(false);
              document.getElementById('auth-section')?.scrollIntoView({ behavior: 'smooth' });
            }}
          >
            {t('welcome.get_started')}
          </button>
        </div>
      </nav>

      {/* --- HERO SECTION S VIDEEM --- */}
      <header className="hero-section">
        <video
          autoPlay
          muted
          loop
          playsInline
          poster="/video-placeholder.webp"
          className="background-video"

        >
          <source src="/WelcomeVideo.webm" type="video/webm" />
          {t('welcome.video_unsupported')}
        </video>

        <div className="hero-content">
          <motion.h2
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8 }}
          >
            {t('welcome.hero_title')}
          </motion.h2>
          <motion.p
            initial={{ opacity: 0, y: 20 }}
            animate={{ opacity: 1, y: 0 }}
            transition={{ duration: 0.8, delay: 0.2 }}
          >
            {t('welcome.hero_subtitle')}
          </motion.p>
        </div>
      </header>

      <main>
        {/* --- HOW IT WORKS --- */}
        <section className="how-it-works-section-white">
          <div className="inner-container">
            <motion.div
              className="section-header-dark"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6 }}
            >
              <h2 className="section-title">{t('welcome.how_title')}</h2>
              <p className="section-subtitle-dark">{t('welcome.how_subtitle')}</p>
            </motion.div>

            <div className="how-content-wrapper">
              <div className="steps-list">
                {[
                  { title: t('welcome.step1_title'), desc: t('welcome.step1_desc') },
                  { title: t('welcome.step2_title'), desc: t('welcome.step2_desc') },
                  { title: t('welcome.step3_title'), desc: t('welcome.step3_desc') }
                ].map((step, index) => (
                  <motion.div
                    key={index}
                    className="feature-step-card"
                    initial={{ opacity: 0, x: -40 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.5, delay: index * 0.15 }}
                  >
                    <div className="card-accent" />
                    <div className="step-text">
                      <h3>{step.title}</h3>
                      <p>{step.desc}</p>
                    </div>
                  </motion.div>
                ))}
              </div>

              <motion.div
                className="mac-preview"
                initial={{ opacity: 0, x: 40 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.7, delay: 0.2 }}
              >
                <img src="/mac2.webp" alt={t('welcome.preview_alt')} />
              </motion.div>
            </div>
          </div>
        </section>

        {/* --- FEATURES SEKCE --- */}
        <section className="features-section">
          <div className="features-container">
            <motion.div
              className="section-header"
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true, amount: 0.2 }}
              transition={{ duration: 0.6 }}
            >
              <h2 className="section-title">{t('welcome.features_title')}</h2>
              <p className="section-subtitle">{t('welcome.features_subtitle')}</p>
            </motion.div>

            <div className="features-grid">
              {[
                { icon: <Map size={32} />, title: t('welcome.feature1_title'), desc: t('welcome.feature1_desc') },
                { icon: <BarChart3 size={32} />, title: t('welcome.feature2_title'), desc: t('welcome.feature2_desc') },
                { icon: <BookOpen size={32} />, title: t('welcome.feature3_title'), desc: t('welcome.feature3_desc') }
              ].map((feature, index) => (
                <motion.div
                  key={index}
                  className="feature-card"
                  initial={{ opacity: 0, y: 40 }}
                  whileInView={{ opacity: 1, y: 0 }}
                  viewport={{ once: true, amount: 0.2 }}
                  transition={{ duration: 0.5, delay: index * 0.15 }}
                >
                  <div className="icon-box">
                    {feature.icon}
                  </div>
                  <h3>{feature.title}</h3>
                  <p>{feature.desc}</p>
                </motion.div>
              ))}
            </div>
          </div>
        </section>

        {/* --- AUTH SEKCE --- */}
        <motion.div
          className="auth-section"
          id="auth-section"
          initial={{ opacity: 0, scale: 0.95 }}
          whileInView={{ opacity: 1, scale: 1 }}
          viewport={{ once: true, amount: 0.2 }}
          transition={{ duration: 0.6 }}
        >
          <div className="auth-wrapper">
            {/* PŘIDÁNO: Suspense obaluje líně načítaný formulář */}
            <Suspense fallback={<div style={{ height: '400px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>{t('welcome.loading_form')}</div>}>
              <AuthForm
                isLogin={isLogin}
                toggleAuth={() => setIsLogin(!isLogin)}
              />
            </Suspense>
          </div>
        </motion.div>

        {/* Reviews */}
        <section className="reviews-stats-section-clean">
          <div className="inner-container split-layout">

            <div className="left-content">
              <motion.div
                className="section-header-accent"
                initial={{ opacity: 0, x: -30 }}
                whileInView={{ opacity: 1, x: 0 }}
                viewport={{ once: true, amount: 0.2 }}
                transition={{ duration: 0.6 }}
              >
                <h2 className="section-title-accent">{t('welcome.stories_title_line1')} <br />{t('welcome.stories_title_line2')}</h2>
                <p className="section-subtitle-accent">
                  {t('welcome.stories_subtitle')}
                </p>
              </motion.div>

              <div className="stats-cards-vertical">
                {[
                  { val: "12k", desc: t('welcome.stat1_desc') },
                  { val: t('welcome.stat2_value'), desc: t('welcome.stat2_desc') },
                  { val: "190+", desc: t('welcome.stat3_desc') }
                ].map((stat, index) => (
                  <motion.div
                    key={index}
                    className="stat-card"
                    initial={{ opacity: 0, x: -30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.5, delay: index * 0.15 }}
                  >
                    <div className="card-accent" />
                    <div className="stat-content">
                      <div className="stat-value">{stat.val}</div>
                      <div className="stat-desc">{stat.desc}</div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

            <div className="right-content">
              <div className="reviews-stack">
                {[
                  { name: "Alex Miller", role: t('welcome.review1_role'), img: "/profPicMan2.webp", stars: 5, text: t('welcome.review1_text') },
                  { name: "Sarah Jenkins", role: t('welcome.review2_role'), img: "/profPicWom.webp", stars: 4.5, text: t('welcome.review2_text') },
                  { name: "James Wilson", role: t('welcome.review3_role'), img: "/profPicMan.webp", stars: 5, text: t('welcome.review3_text') }
                ].map((rev, index) => (
                  <motion.div
                    key={index}
                    className="review-card"
                    initial={{ opacity: 0, x: 30 }}
                    whileInView={{ opacity: 1, x: 0 }}
                    viewport={{ once: true, amount: 0.2 }}
                    transition={{ duration: 0.5, delay: index * 0.15 }}
                  >
                    <p className="review-text">"{rev.text}"</p>
                    <div className="card-footer">
                      <div className="author-info">
                        <img src={rev.img} alt={rev.name} className="author-photo" />
                        <div className="author-text">
                          <span className="author-name">{rev.name}</span>
                          <span className="author-role">{rev.role}</span>
                        </div>
                      </div>
                      <div className="stars-row">
                        {[...Array(Math.floor(rev.stars))].map((_, i) => (
                          <Star key={i} size={13} fill="#ffc107" color="#ffc107" />
                        ))}
                        {rev.stars % 1 !== 0 && <StarHalf size={13} fill="#ffc107" color="#ffc107" />}
                      </div>
                    </div>
                  </motion.div>
                ))}
              </div>
            </div>

          </div>
        </section>
      </main>

      <footer className="welcome-footer">
        <div className="footer-container">

          <div className="footer-column brand-info">
            <div className="footer-logo">
              <img src="/logo.png" alt="TravelLog" />
              <h3>TRAVEL LOG</h3>
            </div>
            <p>{t('welcome.footer_tagline')}</p>
            <div className="social-icons">
              <a href="#" aria-label={t('welcome.social_facebook')}><FaFacebook size={20} /></a>
              <a href="#" aria-label={t('welcome.social_instagram')}><FaInstagram size={20} /></a>
              <a href="#" aria-label={t('welcome.social_x')}><FaXTwitter size={20} /></a>
              <a href="#" aria-label={t('welcome.social_youtube')}><FaYoutube size={20} /></a>
            </div>
          </div>

          <div className="footer-column">
            <h4>{t('welcome.office_title')}</h4>
            <ul className="contact-list">
              <li><MapPin size={18} /> 123 Explorer Blvd, Prague, Czechia</li>
              <li><Mail size={18} /> hello@travellog.com</li>
              <li><Phone size={18} /> +420 123 456 789</li>
            </ul>
          </div>

          <div className="footer-column">
            <h4>{t('welcome.legal_title')}</h4>
            <ul className="footer-links">
              <li><a href="#">{t('welcome.link_terms')}</a></li>
              <li><a href="#">{t('welcome.link_privacy')}</a></li>
              <li><a href="#">{t('welcome.link_cookies')}</a></li>
              <li><a href="#">{t('welcome.link_support')}</a></li>
            </ul>
          </div>

        </div>

        <div className="footer-bottom">
          <p>{t('welcome.copyright')}</p>
        </div>
      </footer>
    </div>
  );
};

export default WelcomeScreen;