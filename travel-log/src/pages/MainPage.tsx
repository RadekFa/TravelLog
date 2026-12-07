import React, { lazy, Suspense, useState, useMemo } from 'react';
import { Link } from 'react-router-dom';
import { House, Plus, Plane } from 'lucide-react';
import PageHeader from '../components/PageHeader';
import SimpleWorldMap, { MapLegendChips } from '../components/SimpleWorldMap';
import CountryPicker from '../components/CountryPicker';
import MapLegend from '../components/MapLegend';
import ProgressBar from '../components/ProgressBar';
import TripCard from '../components/TripCard';
import TripCountdown from '../components/TripCountdown';
import OnThisDay from '../components/OnThisDay';
import GameReminder from '../components/GameReminder';
import HomeOnboarding from '../components/HomeOnboarding';
import { plannedTrips, startedTrips, tripStatus } from '../utils/tripStatus';
import { useTrips } from '../context/TripContext';
import { useAuth } from '../context/AuthContext';
import { useSettings } from '../context/SettingsContext';
import { useWishlist } from '../context/WishlistContext';
import { useLanguage } from '../context/LanguageContext';
import { coverPhoto } from "../utils/media";
import { API_URL } from '../config/api';
import { tripDays } from '../utils/format';
import { useCountries } from '../utils/useCountries';
import { TOTAL_COUNTRIES } from '../services/countriesApi';
import '../styles/pagesStyles/MainPage.scss';

// okno přidání cesty (i s oslavou po uložení) se stáhne až při otevření
const AddTripModal = lazy(() => import('../components/AddTripModal'));

const RECENT_TRIPS = 10;

// pozdrav podle denní doby
const greetingKey = (hour: number) => hour < 12 ? 'main_page.greeting_morning' : hour < 18 ? 'main_page.greeting_afternoon' : 'main_page.greeting_evening';

const MainPage: React.FC = () => {
    const [isModalOpen, setModalOpen] = useState(false);
    // jen celkový počet států pro cíl a statistiky; bez číselníku stačí pevný počet
    const { countries: allCountries } = useCountries();
    const { trips: allTrips } = useTrips();
    // statistiky a poslední cesty počítají jen cesty, které už začaly
    const trips = useMemo(() => startedTrips(allTrips), [allTrips]);
    const upcoming = useMemo(() => plannedTrips(allTrips), [allTrips]);
    const ongoing = trips.find((trip) => tripStatus(trip) === 'ongoing');
    const spotlight = ongoing ?? upcoming[0];
    const { user } = useAuth();
    const { settings, updateSettings } = useSettings();
    const { t } = useLanguage();


    const visitedCountries = trips.map(trip => trip.country);
    const visitedIsoCodes = new Set(visitedCountries.map(c => c.isoCode));
    const uniqueVisitedCount = visitedIsoCodes.size;
    const { items: wishItems } = useWishlist();
    const continentCount = new Set(visitedCountries.map(c => c.continent)).size;
    const daysTravelled = trips.reduce((sum, trip) => sum + tripDays(trip.arrivalDate, trip.departureDate), 0);

    const recentTrips = useMemo(
        () => [...trips].sort((a, b) => b.arrivalDate.localeCompare(a.arrivalDate)).slice(0, RECENT_TRIPS),
        [trips]
    );

    const firstName = (user?.fullName || user?.username || '').split(' ')[0];
    // nový cestovatel bez jediné cesty dostane místo prázdných sekcí průvodce prvními kroky
    const isNewTraveller = allTrips.length === 0;

    return (
        <div className="main-page-layout">
            <div className="page">
                <PageHeader
                    eyebrow={t(greetingKey(new Date().getHours()), { name: firstName })}
                    title={t('main_page.heading')}
                    actions={
                        <button type="button" className="btn btn-primary add-trip-button" onClick={() => setModalOpen(true)}
                                aria-label={t('main_page.add_trip')}>
                            <Plus size={20} strokeWidth={2.5} />
                            <span>{t('main_page.add_trip')}</span>
                        </button>
                    }
                />

                {isModalOpen && (
                    <Suspense fallback={null}>
                        <AddTripModal isOpen onClose={() => setModalOpen(false)} />
                    </Suspense>
                )}

                {isNewTraveller ? (
                    <HomeOnboarding name={firstName} hasHome={!!settings.homeCountry} onAddTrip={() => setModalOpen(true)}
                                    onPickHome={(code) => updateSettings({ homeCountry: code })} />
                ) : !settings.homeCountry && (
                    <section className="card home-prompt fade-in-up">
                        <span className="home-prompt-icon tone-navy"><House size={20} /></span>
                        <div>
                            <h2>{t('home.prompt_title')}</h2>
                            <p>{t('home.prompt_text')}</p>
                        </div>
                        <div className="home-prompt-picker">
                            <CountryPicker onSelect={(code) => updateSettings({ homeCountry: code })} placeholder={t('home.pick_placeholder')} />
                        </div>
                    </section>
                )}

                {spotlight && <TripCountdown trip={spotlight} />}
                <OnThisDay />

                <div className="home-grid fade-in-up">
                    <section className="card home-map-card" aria-label={t('main_page.map_title')}>
                        <div className="home-card-heading">
                            <h2>{t('main_page.map_title')}</h2>
                            <span>{t('main_page.map_hint')}</span>
                        </div>
                        <SimpleWorldMap expandable />
                        <MapLegendChips visitedCount={uniqueVisitedCount} hasHome={!!settings.homeCountry}
                                        wishCount={wishItems.filter((item) => !visitedIsoCodes.has(item.countryCode)).length}
                                        plannedCount={new Set(upcoming.map((trip) => trip.country.isoCode).filter((code) => !visitedIsoCodes.has(code))).size} />
                    </section>

                    <div className="home-side">
                        <MapLegend
                            visitedCount={uniqueVisitedCount}
                            totalCount={allCountries?.length || TOTAL_COUNTRIES}
                            continentCount={continentCount}
                            tripCount={trips.length}
                            daysTravelled={daysTravelled}
                        />
                        <ProgressBar visitedCount={uniqueVisitedCount} travelGoal={settings.travelGoal} />
                    </div>
                </div>

                {!isNewTraveller && (
                    <>
                        <div className="section-title">
                            <h2>{t('main_page.recent_title')}</h2>
                            {trips.length > 0 && <Link className="section-link" to="/profile">{t('main_page.see_all')}</Link>}
                        </div>
                        {recentTrips.length > 0 ? (
                            <div className="home-trips-row">
                                {recentTrips.map((trip) => (
                                    <TripCard key={trip.id} to={`/trips/${trip.id}`} isoCode={trip.country.isoCode}
                                              arrivalDate={trip.arrivalDate} departureDate={trip.departureDate}
                                              photoCount={trip.photos.length} transportMode={trip.transportMode}
                                              coverUrl={coverPhoto(trip.photos) ? `${API_URL}${coverPhoto(trip.photos)!.url}` : null} />
                                ))}
                            </div>
                        ) : (
                            <div className="card empty-state">
                                <span className="empty-icon"><Plane size={28} /></span>
                                <h3>{t('main_page.recent_empty_title')}</h3>
                                <p>{t('main_page.recent_empty_text')}</p>
                                <button type="button" className="btn btn-primary" onClick={() => setModalOpen(true)}>
                                    <Plus size={18} /> {t('main_page.add_trip')}
                                </button>
                            </div>
                        )}
                    </>
                )}

                <GameReminder />
            </div>

        </div>
    );
};

export default MainPage;
