import React, { useMemo, useState } from "react";
import { Link } from "react-router-dom";
import { ComposableMap, Geographies, Geography } from "react-simple-maps";
import { Compass, Plane, Sparkles, Users } from "lucide-react";
import { useTrips } from "../context/TripContext";
import { useLanguage } from "../context/LanguageContext";
import { WORLD_MAP_URL } from "../config/mapStyles";
import { translationsData } from "../data/translations";
import { compareCountries, togetherSuggestions } from "../utils/compare";
import { startedTrips } from "../utils/tripStatus";
import { countryFlag } from "../utils/countryAssets";
import WishButton from "./WishButton";
import "../styles/componentsStyles/FriendCompare.scss";

const ALL_COUNTRIES = Object.keys(translationsData.en.countries);
type Category = 'both' | 'mine' | 'theirs' | 'none';

const FILL: Record<Category, string> = {
  both: 'var(--compare-both)',
  mine: 'var(--compare-mine)',
  theirs: 'url(#compare-theirs-pattern)',
  none: 'var(--map-country-default)',
};

// řádek vlajek se státy; u států, kde jsi nebyl, srdíčko pro seznam přání
const CountryChips: React.FC<{ codes: string[]; wish?: boolean; extra?: (iso: string) => string }> = ({ codes, wish, extra }) => {
  const { t } = useLanguage();
  return (
    <ul className="compare-chips">
      {codes.map((iso) => (
        <li key={iso}>
          <Link to={`/country/${iso}`}>
            <img src={countryFlag(iso)} alt="" />
            <span>{t(`countries.${iso}`)}{extra && <small>{extra(iso)}</small>}</span>
          </Link>
          {wish && <WishButton isoCode={iso} compact />}
        </li>
      ))}
    </ul>
  );
};

// srovnání map s přítelem: společné státy, kam tě může vzít on, kam ty jeho, a tipy na společnou cestu
const FriendCompare: React.FC<{ friendName: string; friendCountries: Set<string> }> = ({ friendName, friendCountries }) => {
  const { trips } = useTrips();
  const { t, plural, lang } = useLanguage();
  const [hover, setHover] = useState<string | null>(null);
  const name = (iso: string) => t(`countries.${iso}`);

  const mine = useMemo(() => new Set(startedTrips(trips).map((trip) => trip.country.isoCode)), [trips]);
  const comparison = useMemo(() => compareCountries(mine, friendCountries, (iso) => t(`countries.${iso}`)), [mine, friendCountries, t]);
  const suggestions = useMemo(() => togetherSuggestions(mine, friendCountries, ALL_COUNTRIES), [mine, friendCountries]);

  const categoryOf = (iso: string | null): Category => {
    if (!iso) return 'none';
    const a = mine.has(iso);
    const b = friendCountries.has(iso);
    return a && b ? 'both' : a ? 'mine' : b ? 'theirs' : 'none';
  };
  const label = (category: Category) => t(`compare.legend_${category}`, { name: friendName });

  return (
    <section className="card user-profile-card friend-compare fade-in-up">
      <header className="compare-header">
        <div>
          <h2><Users size={20} /> {t('compare.title')}</h2>
          <p>{t('compare.subtitle', { name: friendName })}</p>
        </div>
        <div className="compare-score" aria-label={t('compare.similarity_label', { percent: comparison.similarity })}>
          <strong>{comparison.similarity} %</strong>
          <span>{t('compare.similarity')}</span>
        </div>
      </header>

      <div className="compare-legend">
        <span><i className="swatch both" /> {label('both')} · {comparison.both.length}</span>
        <span><i className="swatch mine" /> {label('mine')} · {comparison.onlyMine.length}</span>
        <span><i className="swatch theirs" /> {label('theirs')} · {comparison.onlyTheirs.length}</span>
      </div>

      <div className="compare-map">
        <ComposableMap viewBox="70 80 740 400" projectionConfig={{ scale: 160 }}>
          <defs>
            {/* státy jen přítele: šrafování, aby se nerozlišovaly jen barvou */}
            <pattern id="compare-theirs-pattern" patternUnits="userSpaceOnUse" width="3" height="3" patternTransform="rotate(45)">
              <rect width="3" height="3" fill="var(--compare-theirs)" />
              <rect width="1.1" height="3" fill="var(--compare-both)" />
            </pattern>
          </defs>
          <Geographies geography={WORLD_MAP_URL}>
            {({ geographies }) => geographies.map((geo) => {
              const iso = geo.properties.iso as string | null;
              const category = categoryOf(iso);
              const style = { fill: FILL[category], stroke: 'var(--map-country-stroke)', strokeWidth: 0.5, outline: 'none' };
              return (
                <Geography key={geo.rsmKey} geography={geo}
                           style={{ default: style, hover: { ...style, opacity: 0.8 }, pressed: style }}
                           onMouseEnter={() => iso && setHover(iso)} onMouseLeave={() => setHover(null)}>
                  {iso && <title>{`${name(iso)} – ${label(category)}`}</title>}
                </Geography>
              );
            })}
          </Geographies>
        </ComposableMap>
        {hover && <span className="compare-hover">{name(hover)} · {label(categoryOf(hover))}</span>}
      </div>

      <div className="compare-lists">
        <div>
          <h3><Sparkles size={16} /> {t('compare.both_title')}</h3>
          {comparison.both.length > 0
            ? <CountryChips codes={comparison.both} />
            : <p className="compare-empty">{t('compare.both_empty')}</p>}
        </div>
        <div>
          <h3><Plane size={16} /> {t('compare.theirs_title', { name: friendName })}</h3>
          {comparison.onlyTheirs.length > 0
            ? <CountryChips codes={comparison.onlyTheirs} wish />
            : <p className="compare-empty">{t('compare.theirs_empty', { name: friendName })}</p>}
        </div>
        <div>
          <h3><Plane size={16} className="flip" /> {t('compare.mine_title', { name: friendName })}</h3>
          {comparison.onlyMine.length > 0
            ? <CountryChips codes={comparison.onlyMine} />
            : <p className="compare-empty">{t('compare.mine_empty')}</p>}
        </div>
        <div>
          <h3><Compass size={16} /> {t('compare.together_title')}</h3>
          {suggestions.length > 0
            ? <CountryChips codes={suggestions.map((s) => s.isoCode)} wish
                            extra={(iso) => t('compare.km', { km: suggestions.find((s) => s.isoCode === iso)!.km.toLocaleString(lang) })} />
            : <p className="compare-empty">{t('compare.together_empty')}</p>}
          {suggestions.length > 0 && <p className="compare-hint">{plural('compare.together_hint', suggestions.length)}</p>}
        </div>
      </div>
    </section>
  );
};

export default FriendCompare;
