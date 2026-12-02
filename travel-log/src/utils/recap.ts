// Rok v cestování: které obrazovky příběhu ukázat a nejvzdálenější stát od domova.
import type { Recap } from '../services/recapApi';
import { countryCentroids } from '../data/countryCentroids';
import { distanceKm } from './geo';

export type RecapSlideId = 'intro' | 'countries' | 'days' | 'map' | 'longest' | 'memories' | 'social' | 'transport' | 'outro';

// obrazovky bez dat se přeskočí; rok bez cest nemá žádnou
export const recapSlides = (recap: Recap): RecapSlideId[] => {
  if (recap.trips === 0) return [];
  const slides: RecapSlideId[] = ['intro', 'countries', 'days', 'map', 'longest'];
  if (recap.photos + recap.videos + recap.entries > 0) slides.push('memories');
  if (recap.likes + recap.comments > 0) slides.push('social');
  if (Object.keys(recap.transport).length > 0) slides.push('transport');
  slides.push('outro');
  return slides;
};

// nejvzdálenější stát roku od domovské země (podle středů států)
export const farthestFromHome = (home: string | null, countries: string[]): { iso: string; km: number } | null => {
  if (!home || !countryCentroids[home]) return null;
  return countries
    .filter((iso) => iso !== home && countryCentroids[iso])
    .map((iso) => ({ iso, km: Math.round(distanceKm(countryCentroids[home], countryCentroids[iso])) }))
    .sort((a, b) => b.km - a.km)[0] ?? null;
};

// v prosinci a lednu se na hlavní stránce nabízí shrnutí roku (v lednu toho předchozího)
export const recapYearToOffer = (today: Date): number | null => {
  const month = today.getMonth();
  if (month === 11) return today.getFullYear();
  if (month === 0) return today.getFullYear() - 1;
  return null;
};
