// Výpočty nad středy států pro plánované trasy.
import { countryCentroids } from '../data/countryCentroids';

const EARTH_RADIUS_KM = 6371;
const toRad = (deg: number) => (deg * Math.PI) / 180;

// vzdušná vzdálenost dvou bodů [šířka, délka] po povrchu Země (haversinova formule)
export const distanceKm = ([lat1, lng1]: [number, number], [lat2, lng2]: [number, number]): number => {
  const dLat = toRad(lat2 - lat1);
  const dLng = toRad(lng2 - lng1);
  const a = Math.sin(dLat / 2) ** 2 + Math.cos(toRad(lat1)) * Math.cos(toRad(lat2)) * Math.sin(dLng / 2) ** 2;
  return 2 * EARTH_RADIUS_KM * Math.asin(Math.sqrt(a));
};

// přibližná délka trasy: součet vzdušných vzdáleností mezi středy po sobě jdoucích států
export const routeDistanceKm = (countryCodes: string[]): number => {
  let total = 0;
  for (let i = 1; i < countryCodes.length; i++) {
    const from = countryCentroids[countryCodes[i - 1]];
    const to = countryCentroids[countryCodes[i]];
    if (from && to) total += distanceKm(from, to);
  }
  return Math.round(total);
};

// střed a přiblížení mapy tak, aby byly vidět všechny zastávky (pro ZoomableGroup: [délka, šířka])
export const routeViewport = (countryCodes: string[]): { center: [number, number]; zoom: number } => {
  const points = countryCodes.map((code) => countryCentroids[code]).filter(Boolean);
  if (points.length === 0) return { center: [15, 30], zoom: 1 };

  const lats = points.map(([lat]) => lat);
  const lngs = points.map(([, lng]) => lng);
  const latSpan = Math.max(...lats) - Math.min(...lats);
  const lngSpan = Math.max(...lngs) - Math.min(...lngs);
  // mapa je zhruba dvakrát širší než vyšší; rezerva 1.6× kolem krajních zastávek
  const span = Math.max(lngSpan, latSpan * 2, 10) * 1.6;
  return {
    center: [(Math.max(...lngs) + Math.min(...lngs)) / 2, (Math.max(...lats) + Math.min(...lats)) / 2],
    zoom: Math.min(8, Math.max(1, 300 / span)),
  };
};

// měřítko Mercatorova zobrazení tak, aby stát zhruba vyplnil mapu (malé státy mají horní mez)
export const mapScaleFor = (areaKm2: number, latitude: number): number => {
  const raw = 1_400_000 / Math.sqrt(Math.max(areaKm2, 1));
  // Mercator státy u pólů zvětšuje, proto se měřítko úměrně zmenší
  const corrected = raw * Math.cos((latitude * Math.PI) / 180);
  return Math.min(Math.max(corrected, 220), 9000);
};

// přiblížení mapy na stát podle jeho rozlohy (stránka Kam příště?)
export const zoomForArea = (areaKm2: number): number => Math.min(8, Math.max(2, 2000 / Math.sqrt(Math.max(areaKm2, 1))));
