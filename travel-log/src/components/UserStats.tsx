import { CalendarHeart, Earth, Flag, Target } from "lucide-react";
import { useAuth } from "../context/AuthContext";
import { useTrips } from "../context/TripContext";
import { startedTrips, travelingSince } from "../utils/tripStatus";
import { useSettings } from "../context/SettingsContext";
import { useLanguage } from '../context/LanguageContext';
import '../styles/componentsStyles/UserStats.scss';

// čtyři souhrnná čísla profilu
const UserStats = () => {
  const { user } = useAuth();
  const { trips: allTrips } = useTrips();
  const trips = startedTrips(allTrips);
  const { settings } = useSettings();
  const { t } = useLanguage();

  const visitedCount = new Set(trips.map(trip => trip.country.isoCode)).size;
  const continentCount = new Set(trips.map(trip => trip.country.continent)).size;
  const goalPercentage = settings.travelGoal > 0 ? Math.round((visitedCount / settings.travelGoal) * 100) : 0;

  const stats = [
    { key: 'countries', icon: Flag, tint: 'azure', value: visitedCount, label: t('user_stats.countries_visited') },
    { key: 'continents', icon: Earth, tint: 'soft', value: continentCount, label: t('user_stats.continents_visited') },
    { key: 'goal', icon: Target, tint: 'azure', value: `${goalPercentage}%`, label: t('user_stats.travel_goal') },
    { key: 'since', icon: CalendarHeart, tint: 'ocean', value: travelingSince(user?.registrationYear, allTrips) ?? new Date().getFullYear(), label: t('user_stats.traveling_since') },
  ];

  return (
    <div className="travel-stats">
      {stats.map(({ key, icon: Icon, tint, value, label }) => (
        <div key={key} className="stat-box card">
          <span className={`stat-icon tone-${tint}`}><Icon size={18} /></span>
          <p className="stats-amount">{value}</p>
          <p className="stats-label">{label}</p>
        </div>
      ))}
    </div>
  );
};

export default UserStats;
