import React from 'react';
import type { WeatherCondition } from '../services/weatherApi';

// barevné ikony počasí (slunce žluté, mraky bílé, déšť modrý) – po vzoru systémových ikon
const SUN = '#ffd60a';
const MOON = '#f4f1d0';
const CLOUD = '#ffffff';
const CLOUD_DARK = '#cfd8e3';
const RAIN = '#64d2ff';

const Sun: React.FC<{ x?: number; y?: number; r?: number }> = ({ x = 16, y = 16, r = 6 }) => (
  <g>
    <circle cx={x} cy={y} r={r} fill={SUN} />
    {Array.from({ length: 8 }, (_, i) => {
      const angle = (i * Math.PI) / 4;
      const inner = r + 2.5;
      const outer = r + 5;
      return <line key={i} x1={x + Math.cos(angle) * inner} y1={y + Math.sin(angle) * inner}
                   x2={x + Math.cos(angle) * outer} y2={y + Math.sin(angle) * outer}
                   stroke={SUN} strokeWidth={2} strokeLinecap="round" />;
    })}
  </g>
);

const Moon: React.FC<{ x?: number; y?: number; s?: number }> = ({ x = 0, y = 0, s = 1 }) => (
  <path transform={`translate(${x} ${y}) scale(${s})`} fill={MOON}
        d="M20.5 22.5A9 9 0 0 1 13.1 6.4 10 10 0 1 0 25.6 18.9a9 9 0 0 1-5.1 3.6z" />
);

const Cloud: React.FC<{ y?: number; color?: string }> = ({ y = 0, color = CLOUD }) => (
  <path transform={`translate(0 ${y})`} fill={color}
        d="M9.5 26h14a5.5 5.5 0 0 0 .9-10.93A8 8 0 0 0 9.1 16.6 4.75 4.75 0 0 0 9.5 26z" />
);

interface WeatherIconProps {
  condition: WeatherCondition;
  isDay?: boolean;
  size?: number;
  title?: string;
}

const WeatherIcon: React.FC<WeatherIconProps> = ({ condition, isDay = true, size = 28, title }) => {
  let content: React.ReactNode;
  switch (condition) {
    case 'clear':
      content = isDay ? <Sun /> : <Moon x={1} y={0} s={0.95} />;
      break;
    case 'partly':
      content = <>
        {isDay ? <Sun x={11} y={11} r={5} /> : <Moon x={-2} y={-3} s={0.75} />}
        <Cloud y={2} />
      </>;
      break;
    case 'cloudy':
      content = <><Cloud y={-3} color={CLOUD_DARK} /><Cloud y={1} /></>;
      break;
    case 'fog':
      content = <>
        <Cloud y={-5} />
        {[24, 28].map((ly) => <line key={ly} x1={7} x2={25} y1={ly} y2={ly} stroke={CLOUD_DARK} strokeWidth={2} strokeLinecap="round" />)}
      </>;
      break;
    case 'drizzle':
    case 'rain':
      content = <>
        <Cloud y={-5} />
        {[11, 16, 21].map((lx) => condition === 'rain'
          ? <line key={lx} x1={lx} y1={24} x2={lx - 2} y2={29} stroke={RAIN} strokeWidth={2.2} strokeLinecap="round" />
          : <circle key={lx} cx={lx - 1} cy={26.5} r={1.4} fill={RAIN} />)}
      </>;
      break;
    case 'snow':
      content = <>
        <Cloud y={-5} />
        {[[11, 25], [16, 28], [21, 25]].map(([cx, cy]) => <circle key={cx} cx={cx} cy={cy} r={1.7} fill={CLOUD} />)}
      </>;
      break;
    case 'thunder':
      content = <>
        <Cloud y={-5} color={CLOUD_DARK} />
        <path d="M17 20l-4 6h3l-1.5 5 5-7h-3l1.5-4z" fill={SUN} />
      </>;
      break;
  }

  return (
    <svg className="weather-icon" width={size} height={size} viewBox="0 0 32 32" role={title ? 'img' : undefined}
         aria-hidden={title ? undefined : true} aria-label={title}>
      {content}
    </svg>
  );
};

export default WeatherIcon;
