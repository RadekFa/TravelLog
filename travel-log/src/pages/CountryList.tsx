import React, { useState, useEffect, useMemo } from "react";
import { Link } from "react-router-dom";
import DartIcon from "../components/DartIcon";
import { Gamepad2, Search } from "lucide-react";
import BottomMenu from "../components/BottomMenu";
import PageHeader from "../components/PageHeader";
import ContinentRow, { type ExploreCountry } from "../components/ContinentRow";
import CountryCard from "../components/CountryCard";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTrips } from "../context/TripContext";
import { useWishlist } from "../context/WishlistContext";
import { startedTrips } from "../utils/tripStatus";
import { API_URL } from '../config/api';
import "../styles/pagesStyles/CountryList.scss";

const CONTINENTS = ['EU', 'AS', 'AF', 'NA', 'SA', 'OC'];
type VisitFilter = 'all' | 'visited' | 'unvisited' | 'wishlist';

// vyhledávání bez ohledu na diakritiku a velikost písmen ("cesko" najde "Česko")
const normalize = (text: string) => text.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const CountryList: React.FC = () => {
  const { t, plural } = useLanguage();
  const { token } = useAuth();
  const { trips } = useTrips();
  const { codes: wishCodes } = useWishlist();
  const [searchTerm, setSearchTerm] = useState("");
  const [continent, setContinent] = useState<string>('all');
  const [visitFilter, setVisitFilter] = useState<VisitFilter>('all');
  const [countries, setCountries] = useState<ExploreCountry[]>([]);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    if (!token) return;
    fetch(`${API_URL}/api/countries`, { headers: { "Authorization": `Bearer ${token}` } })
      .then((response) => {
        if (!response.ok) throw new Error(t('explore_page.error_fetch'));
        return response.json();
      })
      .then((data: ExploreCountry[]) => setCountries(data))
      .catch((error) => console.error("Backend error:", error))
      .finally(() => setLoading(false));
  }, [token, t]);

  const visitedCodes = useMemo(() => new Set(startedTrips(trips).map((trip) => trip.country.isoCode)), [trips]);

  // státy seřazené podle názvu v aktuálním jazyce
  const sorted = useMemo(
    () => [...countries].sort((a, b) => t(`countries.${a.isoCode}`).localeCompare(t(`countries.${b.isoCode}`))),
    [countries, t]
  );

  const query = normalize(searchTerm.trim());
  const filtered = sorted.filter((c) => {
    if (continent !== 'all' && c.continent !== continent) return false;
    if (visitFilter === 'visited' && !visitedCodes.has(c.isoCode)) return false;
    if (visitFilter === 'unvisited' && visitedCodes.has(c.isoCode)) return false;
    if (visitFilter === 'wishlist' && !wishCodes.has(c.isoCode)) return false;
    return query === '' || normalize(t(`countries.${c.isoCode}`)).includes(query) || normalize(t(`capitals.${c.isoCode}`)).includes(query);
  });

  // bez filtrů se státy ukazují v řadách po kontinentech, jinak v mřížce
  const showRows = continent === 'all' && visitFilter === 'all' && query === '';

  const continentTabs = [{ key: 'all', label: t('explore_page.all') }, ...CONTINENTS.map((c) => ({ key: c, label: t(`continents.${c}`) }))];
  const visitTabs: { key: VisitFilter; label: string }[] = [
    { key: 'all', label: t('explore_page.filter_all') },
    { key: 'visited', label: t('explore_page.filter_visited') },
    { key: 'unvisited', label: t('explore_page.filter_unvisited') },
    { key: 'wishlist', label: t('explore_page.filter_wishlist', { count: wishCodes.size }) },
  ];

  return (
    <div className="country-list-page">
      <div className="page">
        <PageHeader
          eyebrow={t('explore_page.visited_of', { visited: visitedCodes.size, total: countries.length || 196 })}
          title={t('explore_page.title')}
          actions={
            <div className="explore-actions">
              <Link to="/quiz" className="btn btn-secondary surprise-button" aria-label={t('quiz.title')}>
                <Gamepad2 size={18} /> <span>{t('quiz.title')}</span>
              </Link>
              <Link to="/next" className="btn btn-secondary surprise-button" aria-label={t('bottom_menu.next')}>
                <DartIcon size={18} /> <span>{t('bottom_menu.next')}</span>
              </Link>
            </div>
          }
        />

        <div className="explore-controls">
          <label className="search-field">
            <Search size={18} />
            <input
              type="search"
              className="input"
              placeholder={t('explore_page.search_placeholder')}
              value={searchTerm}
              onChange={(e) => setSearchTerm(e.target.value)}
              id="country-search-input"
              aria-label={t('explore_page.search_placeholder')}
            />
          </label>
          <div className="segmented" role="tablist" aria-label={t('explore_page.continent_filter')}>
            {continentTabs.map((tab) => (
              <button key={tab.key} type="button" role="tab" aria-selected={continent === tab.key}
                      className={continent === tab.key ? 'active' : ''} onClick={() => setContinent(tab.key)}>
                {tab.label}
              </button>
            ))}
          </div>
          <div className="segmented" role="tablist" aria-label={t('explore_page.visit_filter')}>
            {visitTabs.map((tab) => (
              <button key={tab.key} type="button" role="tab" aria-selected={visitFilter === tab.key}
                      className={visitFilter === tab.key ? 'active' : ''} onClick={() => setVisitFilter(tab.key)}>
                {tab.label}
              </button>
            ))}
          </div>
        </div>

        {loading ? (
          <div className="explore-skeleton">
            {Array.from({ length: 5 }, (_, i) => <div key={i} className="skeleton" />)}
          </div>
        ) : showRows ? (
          CONTINENTS.map((code) => {
            const inContinent = sorted.filter((c) => c.continent === code);
            return inContinent.length > 0 && (
              <ContinentRow key={code} continent={code} countries={inContinent} visitedCodes={visitedCodes} />
            );
          })
        ) : filtered.length > 0 ? (
          <>
            <p className="explore-count">{plural('explore_page.results', filtered.length)}</p>
            <div className="explore-grid">
              {filtered.map((c) => (
                <CountryCard key={c.isoCode} isoCode={c.isoCode} population={c.population} visited={visitedCodes.has(c.isoCode)} fluid />
              ))}
            </div>
          </>
        ) : (
          <div className="card empty-state">
            <span className="empty-icon"><Search size={26} /></span>
            <h3>{t('explore_page.empty_title')}</h3>
            <p>{t('explore_page.empty_text')}</p>
          </div>
        )}
      </div>
      <BottomMenu />
    </div>
  );
};

export default CountryList;
