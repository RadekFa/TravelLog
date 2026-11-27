import React, { useEffect, useState } from 'react';
import { Droplets, Sun as SunIcon, Thermometer, Wind } from 'lucide-react';
import WeatherIcon from './WeatherIcon';
import { fetchWeather, temperatureColor, type Weather, type WeatherCondition } from '../services/weatherApi';
import { useLanguage } from '../context/LanguageContext';
import '../styles/componentsStyles/WeatherCard.scss';

interface WeatherCardProps {
  lat: number;
  lon: number;
  place: string;
}

const skyClass = (condition: WeatherCondition, isDay: boolean) => {
  const sky = condition === 'drizzle' ? 'rain' : condition;
  return `sky-${sky} ${isDay ? 'sky-day' : 'sky-night'}`;
};

// hodina z místního času "YYYY-MM-DDTHH:mm" bez převodu časového pásma
const hourOf = (time: string) => Number(time.slice(11, 13));

// karta počasí v hlavním městě: aktuální stav, hodinová a týdenní předpověď
const WeatherCard: React.FC<WeatherCardProps> = ({ lat, lon, place }) => {
  const { t, lang } = useLanguage();
  // výsledek se pamatuje i se souřadnicemi, aby se po přechodu na jiný stát neukázalo staré počasí
  const key = `${lat},${lon}`;
  const [result, setResult] = useState<{ key: string; weather: Weather | null; failed: boolean } | null>(null);
  const weather = result?.key === key ? result.weather : null;
  const failed = result?.key === key && result.failed;

  useEffect(() => {
    const controller = new AbortController();
    fetchWeather(lat, lon, controller.signal)
      .then((data) => setResult({ key: `${lat},${lon}`, weather: data, failed: false }))
      .catch((error) => {
        if (controller.signal.aborted) return;
        console.error('Weather load failed:', error);
        setResult({ key: `${lat},${lon}`, weather: null, failed: true });
      });
    return () => controller.abort();
  }, [lat, lon]);

  if (failed) {
    return (
      <section className="weather-card sky-cloudy sky-day weather-failed">
        <p className="weather-place">{t('weather.title', { place })}</p>
        <p>{t('weather.failed')}</p>
      </section>
    );
  }

  if (!weather) {
    return <section className="weather-card weather-loading skeleton" aria-busy="true" aria-label={t('weather.loading')} />;
  }

  const { current, today, hourly, daily } = weather;
  const conditionText = (condition: WeatherCondition) => t(`weather.condition_${condition}`);

  const hourFormat = new Intl.DateTimeFormat(lang, { hour: 'numeric', timeZone: 'UTC' });
  const formatHour = (hour: number) => hourFormat.format(new Date(Date.UTC(2000, 0, 1, hour)));
  const timeFormat = new Intl.DateTimeFormat(lang, { hour: 'numeric', minute: '2-digit', timeZone: 'UTC' });
  const formatTime = (time: string) => time ? timeFormat.format(new Date(Date.UTC(2000, 0, 1, hourOf(time), Number(time.slice(14, 16))))) : '–';
  const dayFormat = new Intl.DateTimeFormat(lang, { weekday: 'short', timeZone: 'UTC' });
  const formatDay = (date: string, index: number) => index === 0
    ? t('weather.today')
    : dayFormat.format(new Date(`${date}T12:00:00Z`));

  const weekMin = Math.min(...daily.map((d) => d.min));
  const weekMax = Math.max(...daily.map((d) => d.max));
  const span = Math.max(1, weekMax - weekMin);

  return (
    <section className={`weather-card ${skyClass(current.condition, current.isDay)}`} aria-label={t('weather.title', { place })}>
      <div className="weather-now">
        <div>
          <p className="weather-place">{t('weather.title', { place })}</p>
          <p className="weather-temperature">{current.temperature}°</p>
          <p className="weather-condition">{conditionText(current.condition)}</p>
          <p className="weather-range">{t('weather.high_low', { high: today.max, low: today.min })}</p>
        </div>
        <WeatherIcon condition={current.condition} isDay={current.isDay} size={84} />
      </div>

      <div className="weather-panel weather-hourly" tabIndex={0} aria-label={t('weather.hourly')}>
        {hourly.map((hour, index) => (
          <div key={hour.time} className="weather-hour">
            <span>{index === 0 ? t('weather.now') : formatHour(hourOf(hour.time))}</span>
            <WeatherIcon condition={hour.condition} isDay={hour.isDay} size={28} title={conditionText(hour.condition)} />
            <strong>{hour.temperature}°</strong>
          </div>
        ))}
      </div>

      <div className="weather-panel weather-daily">
        <p className="weather-panel-title">{t('weather.daily')}</p>
        {daily.map((day, index) => {
          const left = ((day.min - weekMin) / span) * 100;
          const width = Math.max(((day.max - day.min) / span) * 100, 4);
          return (
            <div key={day.date} className="weather-day">
              <span className="weather-day-name">{formatDay(day.date, index)}</span>
              <span className="weather-day-icon">
                <WeatherIcon condition={day.condition} size={26} title={conditionText(day.condition)} />
                {day.precipitationChance != null && day.precipitationChance >= 20 && (
                  <small>{day.precipitationChance} %</small>
                )}
              </span>
              <span className="weather-day-min">{day.min}°</span>
              <span className="weather-bar">
                <span className="weather-bar-fill" style={{
                  left: `${left}%`, width: `${width}%`,
                  background: `linear-gradient(90deg, ${temperatureColor(day.min)}, ${temperatureColor(day.max)})`,
                }} />
                {index === 0 && current.temperature >= day.min && current.temperature <= day.max && (
                  <span className="weather-bar-now" style={{ left: `${((current.temperature - weekMin) / span) * 100}%` }} />
                )}
              </span>
              <span className="weather-day-max">{day.max}°</span>
            </div>
          );
        })}
      </div>

      <div className="weather-details">
        <div className="weather-panel weather-detail">
          <span><Thermometer size={14} /> {t('weather.feels_like')}</span>
          <strong>{current.feelsLike}°</strong>
        </div>
        <div className="weather-panel weather-detail">
          <span><Droplets size={14} /> {t('weather.humidity')}</span>
          <strong>{current.humidity} %</strong>
        </div>
        <div className="weather-panel weather-detail">
          <span><Wind size={14} /> {t('weather.wind')}</span>
          <strong>{current.windSpeed} km/h</strong>
        </div>
        <div className="weather-panel weather-detail">
          <span><SunIcon size={14} /> {t('weather.sun')}</span>
          <strong className="weather-sun">{formatTime(today.sunrise)} – {formatTime(today.sunset)}</strong>
        </div>
      </div>

      <p className="weather-source">{t('weather.source')}</p>
    </section>
  );
};

export default WeatherCard;
