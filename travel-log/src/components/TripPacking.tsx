import React, { useEffect, useMemo, useRef, useState } from "react";
import { Check, CloudSun, Luggage, Plus, Sparkles, X } from "lucide-react";
import { useTrips, type Trip } from "../context/TripContext";
import { useAuth } from "../context/AuthContext";
import { useSettings } from "../context/SettingsContext";
import { useLanguage } from "../context/LanguageContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import { capitalLocations } from "../data/capitalLocations";
import { PACKING_CATEGORIES, packingIcons, packingQuantity, seasonalWeather, suggestPacking, type PackingCategory, type PackingReason } from "../data/packingTemplates";
import { fetchWeather } from "../services/weatherApi";
import { loadCountries } from "../services/countriesCache";
import { celebrate } from "../utils/celebrations";
import { tripDays } from "../utils/format";
import { daysBetween, todayIso } from "../utils/tripStatus";
import { fromIsoDate } from "../utils/date";
import "../styles/componentsStyles/TripPacking.scss";

const LABEL_MAX_LENGTH = 80;
// předpověď Open-Meteo pokrývá týden dopředu
const FORECAST_DAYS = 6;

type WeatherHint = { warm: boolean; cold: boolean; rain: boolean; source: 'forecast' | 'season' };

// počasí v cíli: předpověď pro dny cesty, nebo odhad podle ročního období
const useWeatherHint = (trip: Trip): WeatherHint | null => {
  const location = capitalLocations[trip.country.isoCode];
  const forecastAvailable = !!location && daysBetween(todayIso(), trip.arrivalDate) <= FORECAST_DAYS;
  const [forecast, setForecast] = useState<WeatherHint | null>(null);

  useEffect(() => {
    if (!forecastAvailable || !location) return;
    const controller = new AbortController();
    fetchWeather(location.lat, location.lon, controller.signal)
      .then((weather) => {
        const days = weather.daily.filter((d) => d.date >= trip.arrivalDate && d.date <= trip.departureDate);
        const sample = days.length > 0 ? days : weather.daily;
        setForecast({
          warm: sample.some((d) => d.max >= 25),
          cold: sample.some((d) => d.min <= 5),
          rain: sample.some((d) => (d.precipitationChance ?? 0) >= 50 || d.condition === 'rain' || d.condition === 'thunder'),
          source: 'forecast',
        });
      })
      .catch(() => { /* bez předpovědi se použije odhad podle ročního období */ });
    return () => controller.abort();
  }, [forecastAvailable, location, trip.arrivalDate, trip.departureDate]);

  if (forecastAvailable && forecast) return forecast;
  if (!location) return null;
  const season = seasonalWeather(fromIsoDate(trip.arrivalDate)!.getMonth(), location.lat);
  return { ...season, rain: false, source: 'season' };
};

// kontinent domova (podle nastavení) – cesta na jiný kontinent je „do ciziny“ (pas, adaptér)
const useHomeContinent = (): string | null => {
  const { token } = useAuth();
  const { settings } = useSettings();
  const [continent, setContinent] = useState<string | null>(null);
  useEffect(() => {
    if (!settings.homeCountry) return;
    let ignore = false;
    loadCountries(token)
      .then((countries) => { if (!ignore) setContinent(countries.find((c) => c.isoCode === settings.homeCountry)?.continent ?? null); })
      .catch(() => { /* bez číselníku se počítá s cestou do ciziny */ });
    return () => { ignore = true; };
  }, [token, settings.homeCountry]);
  return settings.homeCountry ? continent : null;
};

// balicí seznam k cestě: návrh podle cesty a počasí, vlastní položky, odškrtávání s oslavou po sbalení
const TripPacking: React.FC<{ trip: Trip }> = ({ trip }) => {
  const { t, plural, lang } = useLanguage();
  const { addPackingItems, setPacked, deletePackingItem } = useTrips();
  const { showAchievement } = useAchievementToast();
  const items = useMemo(() => trip.packing ?? [], [trip.packing]);
  const days = tripDays(trip.arrivalDate, trip.departureDate);
  const weather = useWeatherHint(trip);
  const homeContinent = useHomeContinent();

  const [showSuggestions, setShowSuggestions] = useState(items.length === 0);
  const [selected, setSelected] = useState<Set<string> | null>(null);
  const [label, setLabel] = useState("");
  const [category, setCategory] = useState<PackingCategory>('OTHER');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");

  const suggestions = useMemo(() => {
    const existing = new Set(items.map((i) => i.code).filter(Boolean));
    return suggestPacking({
      days,
      transport: trip.transportMode,
      abroad: !homeContinent || homeContinent !== trip.country.continent,
      warm: weather?.warm ?? false,
      cold: weather?.cold ?? false,
      rain: weather?.rain ?? false,
    }).filter((s) => !existing.has(s.code));
  }, [items, days, trip.transportMode, trip.country.continent, homeContinent, weather]);

  // výchozí výběr návrhů: všechno (uživatel může jednotlivé položky odznačit)
  const chosen = selected ?? new Set(suggestions.map((s) => s.code));
  const packedCount = items.filter((i) => i.packed).length;
  const percent = items.length ? Math.round((packedCount / items.length) * 100) : 0;
  const complete = items.length > 0 && packedCount === items.length;

  // oslava, když uživatel odškrtne poslední položku (ne při otevření stránky)
  const wasComplete = useRef(complete);
  const userAction = useRef(false);
  useEffect(() => {
    if (complete && !wasComplete.current && userAction.current) {
      celebrate({ country: t(`countries.${trip.country.isoCode}`), label: t('packing.stamp'), date: plural('trip_detail.days', days) });
    }
    wasComplete.current = complete;
    userAction.current = false;
  }, [complete, t, plural, trip.country.isoCode, days]);

  const run = async (action: () => Promise<unknown>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (err) {
      console.error("Packing update failed:", err);
      setError(t('packing.err_save'));
    } finally {
      setBusy(false);
    }
  };

  const addSuggestions = () => run(async () => {
    const picked = suggestions.filter((s) => chosen.has(s.code)).map((s) => ({ category: s.category, code: s.code }));
    if (picked.length > 0) await addPackingItems(trip.id, picked);
    setSelected(null);
    setShowSuggestions(false);
  });

  const addCustom = (e: React.FormEvent) => {
    e.preventDefault();
    if (!label.trim()) return;
    run(async () => {
      await addPackingItems(trip.id, [{ category, label: label.trim() }]);
      setLabel("");
    });
  };

  const toggle = (itemId: number, packed: boolean) => run(async () => {
    userAction.current = true;
    const unlocked = await setPacked(trip.id, itemId, packed);
    unlocked.forEach((achievement) => showAchievement({
      code: achievement.code,
      title: t(`achievements.${achievement.code}.title`),
      svgIcon: achievementIcons[achievement.code] ?? fallbackAchievementIcon,
    }));
  });

  const toggleSuggestion = (code: string) => {
    const next = new Set(chosen);
    if (next.has(code)) next.delete(code); else next.add(code);
    setSelected(next);
  };

  const itemName = (item: { code: string | null; label?: string | null }) => {
    const name = item.code ? t(`packing_items.${item.code}`) : item.label ?? '';
    const quantity = packingQuantity(item.code, days);
    return quantity ? `${name} ×${quantity}` : name;
  };

  // návrhy seskupené podle důvodu (proč je aplikace navrhuje)
  const byReason = useMemo(() => {
    const groups = new Map<PackingReason, typeof suggestions>();
    suggestions.forEach((s) => groups.set(s.reason, [...(groups.get(s.reason) ?? []), s]));
    return [...groups.entries()];
  }, [suggestions]);

  return (
    <section className="card trip-packing fade-in-up">
      <header className="packing-header">
        <div className="packing-heading">
          <span className="packing-icon"><Luggage size={18} /></span>
          <div>
            <h2>{t('packing.title')}</h2>
            <p className={complete ? 'complete' : ''}>
              {items.length === 0 ? t('packing.subtitle_empty')
                : complete ? t('packing.complete')
                : t('packing.progress', { packed: packedCount, total: items.length })}
            </p>
          </div>
        </div>
        {items.length > 0 && (
          <div className={`packing-meter${complete ? ' complete' : ''}`} role="progressbar" aria-valuemin={0} aria-valuemax={items.length}
               aria-valuenow={packedCount} aria-label={t('packing.progress', { packed: packedCount, total: items.length })}>
            <span style={{ width: `${percent}%` }} />
            <strong>{percent} %</strong>
          </div>
        )}
      </header>

      {weather && (
        <p className="packing-weather">
          <CloudSun size={16} />
          {t(weather.source === 'forecast' ? 'packing.weather_forecast' : 'packing.weather_season', {
            month: fromIsoDate(trip.arrivalDate)!.toLocaleDateString(lang, { month: 'long' }),
          })}
          {[weather.warm && t('packing.reason_warm'), weather.cold && t('packing.reason_cold'), weather.rain && t('packing.reason_rain')]
            .filter(Boolean).map((text) => <span key={String(text)} className="chip">{text}</span>)}
        </p>
      )}

      {/* návrh položek podle cesty */}
      {suggestions.length > 0 && (showSuggestions ? (
        <div className="packing-suggestions">
          <h3><Sparkles size={16} /> {t('packing.suggestions_title')}</h3>
          {byReason.map(([reason, group]) => (
            <div key={reason} className="packing-reason">
              <span className="packing-reason-label">{t(`packing.reason_${reason}`)}</span>
              <div className="packing-chips">
                {group.map((s) => (
                  <button key={s.code} type="button" className={`packing-chip${chosen.has(s.code) ? ' selected' : ''}`}
                          aria-pressed={chosen.has(s.code)} onClick={() => toggleSuggestion(s.code)}>
                    {chosen.has(s.code) ? <Check size={13} strokeWidth={3} /> : <Plus size={13} />}
                    {itemName(s)}
                  </button>
                ))}
              </div>
            </div>
          ))}
          <div className="packing-suggestions-actions">
            <button type="button" className="btn btn-primary btn-sm" onClick={addSuggestions} disabled={busy || chosen.size === 0}>
              <Plus size={16} /> {plural('packing.add_selected', chosen.size)}
            </button>
            {items.length > 0 && <button type="button" className="btn btn-ghost btn-sm" onClick={() => setShowSuggestions(false)}>{t('add_trip.cancel')}</button>}
          </div>
        </div>
      ) : (
        <button type="button" className="btn btn-secondary btn-sm packing-suggest-button" onClick={() => setShowSuggestions(true)}>
          <Sparkles size={16} /> {plural('packing.more_suggestions', suggestions.length)}
        </button>
      ))}

      {/* seznam po skupinách */}
      {items.length > 0 && (
        <div className="packing-groups">
          {PACKING_CATEGORIES.filter((c) => items.some((i) => i.category === c)).map((cat) => {
            const Icon = packingIcons[cat];
            const group = items.filter((i) => i.category === cat);
            return (
              <div key={cat} className="packing-group">
                <h3><Icon size={15} /> {t(`packing.category_${cat}`)} <span>{group.filter((i) => i.packed).length}/{group.length}</span></h3>
                <ul>
                  {group.map((item) => (
                    <li key={item.id} className={item.packed ? 'packed' : ''}>
                      <label>
                        <input type="checkbox" checked={item.packed} disabled={busy} onChange={() => toggle(item.id, !item.packed)} />
                        <span className="packing-check" aria-hidden="true"><Check size={13} strokeWidth={3.5} /></span>
                        <span className="packing-name">{itemName(item)}</span>
                      </label>
                      <button type="button" className="packing-delete" onClick={() => run(() => deletePackingItem(trip.id, item.id))}
                              aria-label={t('packing.delete', { item: itemName(item) })}><X size={14} /></button>
                    </li>
                  ))}
                </ul>
              </div>
            );
          })}
        </div>
      )}

      <form className="packing-form" onSubmit={addCustom}>
        <input className="input" value={label} onChange={(e) => setLabel(e.target.value)} maxLength={LABEL_MAX_LENGTH}
               placeholder={t('packing.custom_placeholder')} aria-label={t('packing.custom_placeholder')} />
        <select className="input" value={category} onChange={(e) => setCategory(e.target.value as PackingCategory)} aria-label={t('packing.category')}>
          {PACKING_CATEGORIES.map((c) => <option key={c} value={c}>{t(`packing.category_${c}`)}</option>)}
        </select>
        <button type="submit" className="btn btn-primary" disabled={busy || !label.trim()}><Plus size={16} /> {t('packing.add')}</button>
      </form>
      {error && <p className="packing-error" role="alert">{error}</p>}
    </section>
  );
};

export default TripPacking;
