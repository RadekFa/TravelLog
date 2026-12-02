import React, { useMemo } from "react";
import { Link, useNavigate } from "react-router-dom";
import { ChevronLeft, Download, Earth, Heart } from "lucide-react";
import BottomMenu from "../components/BottomMenu";
import { useAuth } from "../context/AuthContext";
import { useTrips } from "../context/TripContext";
import { useWishlist } from "../context/WishlistContext";
import { useLanguage } from "../context/LanguageContext";
import { passportPages, passportStamps, type PassportStamp } from "../utils/passport";
import { downloadPassport } from "../utils/passportImage";
import { fromIsoDate } from "../utils/date";
import "../styles/pagesStyles/PassportPage.scss";

const PER_PAGE = 8;
const TOTAL_COUNTRIES = 196;

type Slot = { kind: 'stamp'; stamp: PassportStamp } | { kind: 'wish'; isoCode: string } | { kind: 'empty' };

// cestovní pas: titulní strana s majitelem a stránky s razítky navštívených států
const PassportPage: React.FC = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const { trips } = useTrips();
  const { items: wishItems } = useWishlist();
  const { t, plural, lang } = useLanguage();

  const stamps = useMemo(() => passportStamps(trips), [trips]);
  const formatDate = (iso: string) => fromIsoDate(iso)!.toLocaleDateString(lang, { day: '2-digit', month: '2-digit', year: 'numeric' });

  // za razítky následují „vybledlá“ místa pro státy ze seznamu přání, stránka se doplní prázdnými poli
  const slots = useMemo<Slot[]>(() => {
    const visited = new Set(stamps.map((s) => s.isoCode));
    const list: Slot[] = [
      ...stamps.map((stamp) => ({ kind: 'stamp' as const, stamp })),
      ...wishItems.filter((w) => !visited.has(w.countryCode)).map((w) => ({ kind: 'wish' as const, isoCode: w.countryCode })),
    ];
    while (list.length === 0 || list.length % PER_PAGE !== 0) list.push({ kind: 'empty' });
    return list;
  }, [stamps, wishItems]);
  const pages = passportPages(slots, PER_PAGE);
  const owner = user?.fullName || user?.username || '';

  const download = () => downloadPassport(stamps, {
    title: t('passport.title').toUpperCase(),
    owner,
    summary: t('passport.stamps_of', { count: stamps.length, total: TOTAL_COUNTRIES }),
    entry: t('passport.entry').toUpperCase(),
    country: (iso) => t(`countries.${iso}`),
    date: formatDate,
  }, 'travellog-pas.png');

  return (
    <div className="passport-page">
      <div className="page">
        <section className="passport-cover fade-in-up">
          <button type="button" className="icon-btn icon-btn-glass passport-back" onClick={() => navigate(-1)} aria-label={t('passport.back')}>
            <ChevronLeft size={22} />
          </button>
          <div className="passport-emblem" aria-hidden="true"><Earth size={46} strokeWidth={1.5} /></div>
          <p className="passport-kicker">{t('passport.title')} · Travel Log</p>
          <h1>{owner}</h1>
          <p className="passport-issued">{t('passport.issued', { year: user?.registrationYear ?? new Date().getFullYear() })}</p>
          <div className="passport-progress" role="progressbar" aria-valuemin={0} aria-valuemax={TOTAL_COUNTRIES} aria-valuenow={stamps.length}
               aria-label={t('passport.title')}>
            <span style={{ width: `${(stamps.length / TOTAL_COUNTRIES) * 100}%` }} />
          </div>
          <p className="passport-count">{t('passport.stamps_of', { count: stamps.length, total: TOTAL_COUNTRIES })}</p>
          <button type="button" className="btn btn-primary" onClick={download} disabled={stamps.length === 0}>
            <Download size={17} /> {t('passport.download')}
          </button>
        </section>

        {stamps.length === 0 && <p className="passport-empty">{t('passport.empty')}</p>}

        <div className="passport-pages">
          {pages.map((page, pageIndex) => (
            <section key={pageIndex} className="passport-sheet" aria-label={t('passport.page', { page: pageIndex + 1 })}>
              <div className="passport-slots">
                {page.map((slot, i) => {
                  const order = pageIndex * PER_PAGE + i;
                  if (slot.kind === 'stamp') {
                    const { stamp } = slot;
                    return (
                      <Link key={stamp.isoCode} to={`/country/${stamp.isoCode}`}
                            className={`passport-stamp-card shape-${stamp.shape} tone-${stamp.tone}`}
                            style={{ '--rotation': `${stamp.rotation}deg`, animationDelay: `${Math.min(order, 24) * 0.06}s` } as React.CSSProperties}
                            aria-label={`${t(`countries.${stamp.isoCode}`)}, ${t('passport.first_visit', { date: formatDate(stamp.firstVisit) })}`}>
                        <span className="stamp-label">{t('passport.entry')}</span>
                        <strong>{t(`countries.${stamp.isoCode}`)}</strong>
                        <span className="stamp-date">{formatDate(stamp.firstVisit)}</span>
                        {stamp.visits > 1 && <span className="stamp-visits">×{stamp.visits}</span>}
                      </Link>
                    );
                  }
                  if (slot.kind === 'wish') {
                    return (
                      <Link key={`wish-${slot.isoCode}`} to={`/country/${slot.isoCode}`} className="passport-stamp-card wish"
                            aria-label={`${t(`countries.${slot.isoCode}`)} – ${t('passport.wish')}`}>
                        <Heart size={16} />
                        <strong>{t(`countries.${slot.isoCode}`)}</strong>
                        <span className="stamp-date">{t('passport.wish')}</span>
                      </Link>
                    );
                  }
                  return <span key={`empty-${order}`} className="passport-stamp-card empty" aria-hidden="true" />;
                })}
              </div>
              <footer>{pageIndex + 1}</footer>
            </section>
          ))}
        </div>

        {stamps.length > 0 && (
          <p className="passport-footnote">{plural('passport.remaining', TOTAL_COUNTRIES - stamps.length)}</p>
        )}
      </div>
      <BottomMenu />
    </div>
  );
};

export default PassportPage;
