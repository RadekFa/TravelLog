// Aktuální počasí a předpověď z Open-Meteo (bez API klíče, data ze státních meteorologických služeb).
// Čas je v místním čase daného místa (timezone=auto).

export type WeatherCondition = 'clear' | 'partly' | 'cloudy' | 'fog' | 'drizzle' | 'rain' | 'snow' | 'thunder';

export interface HourlyWeather {
  time: string;        // místní čas ve formátu YYYY-MM-DDTHH:mm
  temperature: number;
  condition: WeatherCondition;
  isDay: boolean;
}

export interface DailyWeather {
  date: string;        // YYYY-MM-DD
  condition: WeatherCondition;
  min: number;
  max: number;
  precipitationChance: number | null;
}

export interface Weather {
  current: {
    time: string;
    temperature: number;
    feelsLike: number;
    humidity: number;
    windSpeed: number;  // km/h
    condition: WeatherCondition;
    isDay: boolean;
  };
  today: { min: number; max: number; uvIndex: number | null; sunrise: string; sunset: string };
  hourly: HourlyWeather[];
  daily: DailyWeather[];
}

// převod kódu počasí WMO na zjednodušený stav pro ikonu a barvu karty
export const conditionFromCode = (code: number): WeatherCondition => {
  if (code === 0) return 'clear';
  if (code === 1 || code === 2) return 'partly';
  if (code === 3) return 'cloudy';
  if (code === 45 || code === 48) return 'fog';
  if (code >= 51 && code <= 57) return 'drizzle';
  if ((code >= 61 && code <= 67) || (code >= 80 && code <= 82)) return 'rain';
  if ((code >= 71 && code <= 77) || code === 85 || code === 86) return 'snow';
  if (code >= 95) return 'thunder';
  return 'cloudy';
};

// barva teploty pro pruh v denní předpovědi (studená modrá → teplá oranžová)
const TEMPERATURE_STOPS: [number, [number, number, number]][] = [
  [-15, [94, 92, 230]], [0, [100, 210, 255]], [10, [48, 209, 88]], [20, [255, 214, 10]], [30, [255, 159, 10]], [40, [255, 69, 58]],
];

export const temperatureColor = (temperature: number): string => {
  const stops = TEMPERATURE_STOPS;
  if (temperature <= stops[0][0]) return `rgb(${stops[0][1].join(',')})`;
  for (let i = 1; i < stops.length; i++) {
    const [t1, c1] = stops[i];
    const [t0, c0] = stops[i - 1];
    if (temperature <= t1) {
      const k = (temperature - t0) / (t1 - t0);
      return `rgb(${c0.map((c, j) => Math.round(c + (c1[j] - c) * k)).join(',')})`;
    }
  }
  return `rgb(${stops[stops.length - 1][1].join(',')})`;
};

const HOURS_AHEAD = 24;
const CACHE_TTL_MS = 15 * 60 * 1000;
const cache = new Map<string, { at: number; data: Weather }>();

interface OpenMeteoResponse {
  current: { time: string; temperature_2m: number; apparent_temperature: number; relative_humidity_2m: number;
    wind_speed_10m: number; weather_code: number; is_day: number };
  hourly: { time: string[]; temperature_2m: number[]; weather_code: number[]; is_day: number[] };
  daily: { time: string[]; weather_code: number[]; temperature_2m_max: number[]; temperature_2m_min: number[];
    sunrise: string[]; sunset: string[]; uv_index_max: (number | null)[]; precipitation_probability_max: (number | null)[] };
}

// převede odpověď Open-Meteo na model aplikace (samostatně kvůli testům)
export const parseWeather = (data: OpenMeteoResponse): Weather => {
  const currentHour = data.current.time.slice(0, 13); // YYYY-MM-DDTHH
  const start = Math.max(0, data.hourly.time.findIndex((time) => time.slice(0, 13) === currentHour));
  const hourly = data.hourly.time.slice(start, start + HOURS_AHEAD).map((time, i) => ({
    time,
    temperature: Math.round(data.hourly.temperature_2m[start + i]),
    condition: conditionFromCode(data.hourly.weather_code[start + i]),
    isDay: data.hourly.is_day[start + i] === 1,
  }));

  const daily = data.daily.time.map((date, i) => ({
    date,
    condition: conditionFromCode(data.daily.weather_code[i]),
    min: Math.round(data.daily.temperature_2m_min[i]),
    max: Math.round(data.daily.temperature_2m_max[i]),
    precipitationChance: data.daily.precipitation_probability_max[i] ?? null,
  }));

  return {
    current: {
      time: data.current.time,
      temperature: Math.round(data.current.temperature_2m),
      feelsLike: Math.round(data.current.apparent_temperature),
      humidity: Math.round(data.current.relative_humidity_2m),
      windSpeed: Math.round(data.current.wind_speed_10m),
      condition: conditionFromCode(data.current.weather_code),
      isDay: data.current.is_day === 1,
    },
    today: {
      min: daily[0]?.min ?? 0,
      max: daily[0]?.max ?? 0,
      uvIndex: data.daily.uv_index_max[0] != null ? Math.round(data.daily.uv_index_max[0]) : null,
      sunrise: data.daily.sunrise[0] ?? '',
      sunset: data.daily.sunset[0] ?? '',
    },
    hourly,
    daily,
  };
};

// počasí pro dané souřadnice; výsledek se na 15 minut ukládá do paměti
export const fetchWeather = async (lat: number, lon: number, signal?: AbortSignal): Promise<Weather> => {
  const key = `${lat},${lon}`;
  const cached = cache.get(key);
  if (cached && Date.now() - cached.at < CACHE_TTL_MS) return cached.data;

  const params = new URLSearchParams({
    latitude: String(lat),
    longitude: String(lon),
    current: 'temperature_2m,apparent_temperature,relative_humidity_2m,wind_speed_10m,weather_code,is_day',
    hourly: 'temperature_2m,weather_code,is_day',
    daily: 'weather_code,temperature_2m_max,temperature_2m_min,sunrise,sunset,uv_index_max,precipitation_probability_max',
    timezone: 'auto',
    forecast_days: '7',
  });
  const response = await fetch(`https://api.open-meteo.com/v1/forecast?${params}`, { signal });
  if (!response.ok) throw new Error(`Weather request failed: ${response.status}`);
  const data = parseWeather(await response.json());
  cache.set(key, { at: Date.now(), data });
  return data;
};
