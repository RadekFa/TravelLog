import React, { useCallback, useEffect, useRef, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { baseTranslations } from "../data/translations";
import { ArrowDown, ArrowUp, CalendarClock, CheckCircle2, Route as RouteIcon, Trash2 } from "lucide-react";
import PageHeader from "../components/PageHeader";
import { EmptyState, LoadingState } from "../components/StateMessage";
import ConfirmPopover from "../components/ConfirmPopover";
import CountryPicker from "../components/CountryPicker";
import DateRangeInput from "../components/DateRangeInput";
import RouteMap from "../components/RouteMap";
import { useAuth } from "../context/AuthContext";
import { useLanguage } from "../context/LanguageContext";
import { useTrips } from "../context/TripContext";
import { useAlertToast } from "../context/AlertToastContext";
import { useAchievementToast } from "../context/AchievementToastContext";
import { routesApi, type PlannedRoute, type RouteInput, type RouteTrip } from "../services/routesApi";
import { daysBetween, routeStatus, todayIso, tripStatus } from "../utils/tripStatus";
import { formatDateRange } from "../utils/format";
import { countryFlag } from "../utils/countryAssets";
import { routeDistanceKm } from "../utils/geo";
import { fromIsoDate, toIsoDate } from "../utils/date";
import { achievementIcons, fallbackAchievementIcon } from "../data/achievementIcons";
import "../styles/pagesStyles/RouteEditorPage.scss";

// stejné limity hlídá backend (RouteRequest)
const MAX_STOPS = 30;
const NOTE_MAX_LENGTH = 5000;

type DateRange = { start: Date | null; end: Date | null };

// zastávka v editoru; key je stabilní identita pro React při přesouvání
interface StopDraft {
  key: number;
  countryCode: string;
  range: DateRange;
}

// proč nelze trasu zatím převést na cesty (null = lze); budoucí zastávky se stanou naplánovanými cestami
const completionBlocker = (stops: StopDraft[], dirty: boolean): string | null => {
  if (dirty) return 'routes.complete_unsaved';
  if (stops.length === 0) return 'routes.complete_need_stops';
  if (stops.some((s) => !s.range.start || !s.range.end)) return 'routes.complete_need_dates';
  return null;
};

const RouteEditorPage: React.FC = () => {
  const { id } = useParams();
  const isNew = id === undefined;
  const navigate = useNavigate();
  const { token } = useAuth();
  const { t, plural, lang } = useLanguage();
  const { reload: reloadTrips } = useTrips();
  const { showAlert } = useAlertToast();
  const { showAchievement } = useAchievementToast();

  // nová trasa může začít se státem předaným v adrese (např. ze stránky Kam příště?)
  const [searchParams] = useSearchParams();
  const initialCountry = isNew ? searchParams.get("country") : null;

  const nextKey = useRef(0);
  const [loaded, setLoaded] = useState(isNew);
  const [notFound, setNotFound] = useState(false);
  const [completedAt, setCompletedAt] = useState<string | null>(null);
  const [routeTrips, setRouteTrips] = useState<RouteTrip[]>([]);
  const [name, setName] = useState("");
  const [range, setRange] = useState<DateRange>({ start: null, end: null });
  const [note, setNote] = useState("");
  const [stops, setStops] = useState<StopDraft[]>(() =>
    initialCountry && baseTranslations.countries[initialCountry as keyof typeof baseTranslations.countries]
      ? [{ key: nextKey.current++, countryCode: initialCountry, range: { start: null, end: null } }]
      : []);
  const [dirty, setDirty] = useState(false);
  const [busy, setBusy] = useState(false);

  // naplní formulář daty trasy ze serveru (settery a ref jsou stabilní, funkce se nemění)
  const fill = useCallback((route: PlannedRoute) => {
    setName(route.name);
    setRange({ start: fromIsoDate(route.plannedStart), end: fromIsoDate(route.plannedEnd) });
    setNote(route.note ?? "");
    setStops(route.stops.map((stop) => ({
      key: nextKey.current++,
      countryCode: stop.country.isoCode,
      range: { start: fromIsoDate(stop.arrivalDate), end: fromIsoDate(stop.departureDate) },
    })));
    setCompletedAt(route.completedAt);
    setRouteTrips(route.trips ?? []);
    setDirty(false);
  }, []);

  useEffect(() => {
    if (isNew) return;
    let ignore = false;
    routesApi.get(token, Number(id))
      .then((route) => { if (!ignore) { fill(route); setLoaded(true); } })
      .catch(() => { if (!ignore) setNotFound(true); });
    return () => { ignore = true; };
  }, [token, id, isNew, fill]);

  if (notFound) {
    return (
      <div className="page">
        <PageHeader title={t('routes.title')} back="/routes" />
        <EmptyState icon={<RouteIcon size={26} />} text={t('routes.not_found')}
                    action={<Link to="/routes" className="btn btn-secondary btn-sm">{t('routes.back_to_list')}</Link>} />
      </div>
    );
  }
  if (!loaded) return <div className="page"><LoadingState text={t('routes.loading')} className="fullscreen" /></div>;

  // každá úprava formuláře označí trasu jako neuloženou
  const edit = <T,>(setter: (value: T) => void) => (value: T) => { setter(value); setDirty(true); };
  const updateStops = edit(setStops);

  const addStop = (countryCode: string) =>
    updateStops([...stops, { key: nextKey.current++, countryCode, range: { start: null, end: null } }]);
  const moveStop = (index: number, direction: -1 | 1) => {
    const moved = [...stops];
    [moved[index], moved[index + direction]] = [moved[index + direction], moved[index]];
    updateStops(moved);
  };
  const removeStop = (index: number) => updateStops(stops.filter((_, i) => i !== index));
  const setStopRange = (index: number, stopRange: DateRange) =>
    updateStops(stops.map((stop, i) => (i === index ? { ...stop, range: stopRange } : stop)));

  const toInput = (): RouteInput => ({
    name: name.trim(),
    plannedStart: range.start ? toIsoDate(range.start) : null,
    plannedEnd: range.end ? toIsoDate(range.end) : null,
    note,
    stops: stops.map((stop) => ({
      countryCode: stop.countryCode,
      arrivalDate: stop.range.start ? toIsoDate(stop.range.start) : null,
      departureDate: stop.range.end ? toIsoDate(stop.range.end) : null,
    })),
  });

  const save = async (e: React.FormEvent) => {
    e.preventDefault();
    setBusy(true);
    try {
      const saved = isNew ? await routesApi.create(token, toInput()) : await routesApi.update(token, Number(id), toInput());
      fill(saved);
      showAlert(t('routes.saved'), 'success');
      if (isNew) navigate(`/routes/${saved.id}`, { replace: true });
    } catch (error) {
      console.error("Route save failed:", error);
      showAlert(t('routes.save_failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const remove = async () => {
    setBusy(true);
    try {
      await routesApi.remove(token, Number(id));
      navigate('/routes');
    } catch (error) {
      console.error("Route delete failed:", error);
      showAlert(t('routes.delete_failed'), 'error');
      setBusy(false);
    }
  };

  const complete = async () => {
    setBusy(true);
    try {
      const result = await routesApi.complete(token, Number(id));
      fill(result.route);
      await reloadTrips();
      showAlert(result.plannedTrips > 0
        ? plural('routes.trips_scheduled', result.createdTrips)
        : plural('routes.trips_added', result.createdTrips), 'success');
      result.newlyUnlocked.forEach((achievement) => showAchievement({
        code: achievement.code,
        title: t(`achievements.${achievement.code}.title`),
        svgIcon: achievementIcons[achievement.code] ?? fallbackAchievementIcon,
      }));
    } catch (error) {
      console.error("Route completion failed:", error);
      showAlert(t('routes.complete_failed'), 'error');
    } finally {
      setBusy(false);
    }
  };

  const codes = stops.map((stop) => stop.countryCode);
  const blocker = completionBlocker(stops, dirty);
  const today = todayIso();
  // trasa s budoucí zastávkou se převede na naplánované cesty s odpočtem
  const hasFuture = stops.some((s) => s.range.start && toIsoDate(s.range.start) > today);
  const status = routeStatus(routeTrips, today);
  const canSave = name.trim() !== "" && stops.length > 0 && !busy;

  return (
    <div className="route-editor-page">
      <div className="page">
      <PageHeader title={isNew ? t('routes.editor_new_title') : t('routes.editor_edit_title')} back="/routes" />

      <main className="route-editor-layout">
        <form className="route-editor-form card" onSubmit={save}>
          <label className="route-field">
            <span>{t('routes.name_label')}</span>
            <input
              className="input"
              type="text"
              value={name}
              maxLength={100}
              placeholder={t('routes.name_placeholder')}
              onChange={(e) => edit(setName)(e.target.value)}
              required
            />
          </label>

          <div className="route-field">
            <span>{t('routes.dates_label')}</span>
            <DateRangeInput value={range} onChange={edit(setRange)} />
          </div>

          <label className="route-field">
            <span>{t('routes.note_label')}</span>
            <textarea
              className="input"
              value={note}
              rows={3}
              maxLength={NOTE_MAX_LENGTH}
              placeholder={t('routes.note_placeholder')}
              onChange={(e) => edit(setNote)(e.target.value)}
            />
          </label>

          <div className="route-field">
            <span>{t('routes.stops_title')}</span>
            {stops.length === 0 && <p className="route-hint">{t('routes.no_stops')}</p>}
            <ol className="route-stops">
              {stops.map((stop, index) => (
                <li key={stop.key} className="route-stop">
                  <span className="route-stop-number">{index + 1}</span>
                  <div className="route-stop-body">
                    <div className="route-stop-title">
                      <img src={countryFlag(stop.countryCode)} alt="" />
                      <strong>{t(`countries.${stop.countryCode}`)}</strong>
                    </div>
                    <span className="route-stop-dates-label">{t('routes.stop_dates')}</span>
                    <DateRangeInput value={stop.range} onChange={(value) => setStopRange(index, value)} />
                  </div>
                  <div className="route-stop-actions">
                    <button type="button" onClick={() => moveStop(index, -1)} disabled={index === 0} aria-label={t('routes.move_up')} title={t('routes.move_up')}>
                      <ArrowUp size={16} />
                    </button>
                    <button type="button" onClick={() => moveStop(index, 1)} disabled={index === stops.length - 1} aria-label={t('routes.move_down')} title={t('routes.move_down')}>
                      <ArrowDown size={16} />
                    </button>
                    <button type="button" onClick={() => removeStop(index)} aria-label={t('routes.remove_stop')} title={t('routes.remove_stop')}>
                      <Trash2 size={16} />
                    </button>
                  </div>
                </li>
              ))}
            </ol>
            {stops.length < MAX_STOPS && <CountryPicker onSelect={addStop} placeholder={t('routes.add_stop')} />}
          </div>

          <div className="route-editor-buttons">
            <button type="submit" className="btn btn-primary" disabled={!canSave}>
              {busy ? t('routes.saving') : t('routes.save')}
            </button>
            {!isNew && (
              <ConfirmPopover
                message={t('routes.delete_confirm')} confirmLabel={t('routes.yes')} cancelLabel={t('routes.no')} align="start"
                onConfirm={remove}
                renderTrigger={(toggle, open) => (
                  <button type="button" className="btn btn-ghost" onClick={toggle} aria-expanded={open} disabled={busy}>
                    <Trash2 size={16} /> {t('routes.delete')}
                  </button>
                )}
              />
            )}
          </div>
        </form>

        <aside className="route-editor-side">
          <h2>{t('routes.map_title')}</h2>
          <RouteMap countryCodes={codes} />
          {codes.length > 1 && (
            <p className="route-distance">
              {t('routes.total_distance')}: <strong>{t('routes.distance', { km: routeDistanceKm(codes).toLocaleString(lang) })}</strong>
            </p>
          )}

          {!isNew && (
            <section className="route-complete">
              {completedAt ? (
                <>
                  <p className={`route-completed-note status-${status}`}>
                    {status === 'travelled' ? <CheckCircle2 size={18} /> : <CalendarClock size={18} />}
                    {status === 'scheduled' ? t('routes.scheduled_note')
                      : status === 'ongoing' ? t('routes.ongoing_note')
                      : t('routes.completed_note', { date: new Date(completedAt).toLocaleDateString(lang) })}
                  </p>
                  {routeTrips.length > 0 && (
                    <ul className="route-trips">
                      {routeTrips.map((trip) => {
                        const tripState = tripStatus(trip, today);
                        return (
                          <li key={trip.id}>
                            <Link to={`/trips/${trip.id}`}>
                              <img src={countryFlag(trip.countryCode)} alt="" />
                              <span>
                                <strong>{t(`countries.${trip.countryCode}`)}</strong>
                                <small>{formatDateRange(trip.arrivalDate, trip.departureDate, lang)}</small>
                              </span>
                              <span className={`route-trip-state ${tripState}`}>
                                {tripState === 'planned' ? plural('planned.chip_in_days', daysBetween(today, trip.arrivalDate))
                                  : tripState === 'ongoing' ? t('planned.ongoing_chip') : t('routes.trip_done')}
                              </span>
                            </Link>
                          </li>
                        );
                      })}
                    </ul>
                  )}
                  <p className="route-hint">{t('routes.converted_hint')}</p>
                </>
              ) : (
                <>
                  <p className="route-hint">{t(blocker ?? (hasFuture ? 'routes.schedule_hint' : 'routes.complete_hint'))}</p>
                  <button type="button" className="btn btn-primary" onClick={complete} disabled={blocker !== null || busy}>
                    {hasFuture ? <><CalendarClock size={16} /> {t('routes.schedule')}</> : <><CheckCircle2 size={16} /> {t('routes.complete')}</>}
                  </button>
                </>
              )}
            </section>
          )}
        </aside>
      </main>
      </div>

    </div>
  );
};

export default RouteEditorPage;
