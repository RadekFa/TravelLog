// Tisk deníku cesty: náčrt trasy z míst v zápiscích (bez mapových podkladů, aby se dal vytisknout).
import type { TripEntry } from '../context/TripContext';

export interface RouteSketch {
  width: number;
  height: number;
  points: { x: number; y: number; label: string }[];
}

const WIDTH = 640;
const MIN_HEIGHT = 180;
const MAX_HEIGHT = 420;
const PADDING = 48;

// body podle zeměpisné polohy (zjednodušená válcová projekce s korekcí délky podle šířky), v pořadí dnů
// stejné místo po sobě se nekreslí dvakrát; bez aspoň dvou různých míst náčrt nedává smysl
export const routeSketch = (entries: TripEntry[]): RouteSketch | null => {
  const located = [...entries]
    .filter((e) => e.latitude !== null && e.longitude !== null)
    .sort((a, b) => a.entryDate.localeCompare(b.entryDate) || a.id - b.id)
    .filter((e, i, list) => i === 0 || e.latitude !== list[i - 1].latitude || e.longitude !== list[i - 1].longitude);
  if (located.length < 2) return null;

  const midLat = located.reduce((sum, e) => sum + e.latitude!, 0) / located.length;
  const scaleX = Math.cos((midLat * Math.PI) / 180);
  const xs = located.map((e) => e.longitude! * scaleX);
  const ys = located.map((e) => -e.latitude!);
  const [minX, maxX, minY, maxY] = [Math.min(...xs), Math.max(...xs), Math.min(...ys), Math.max(...ys)];
  const spanX = Math.max(maxX - minX, 1e-6);
  const spanY = Math.max(maxY - minY, 1e-6);
  // měřítko se vejde do šířky i do nejvyšší povolené výšky (trasa ze severu na jih jinak vyjede z plochy)
  const scale = Math.min((WIDTH - 2 * PADDING) / spanX, (MAX_HEIGHT - 2 * PADDING) / spanY);
  const height = Math.round(Math.max(MIN_HEIGHT, spanY * scale + 2 * PADDING));
  const offsetX = (WIDTH - spanX * scale) / 2;
  const offsetY = (height - spanY * scale) / 2;

  return {
    width: WIDTH,
    height,
    points: located.map((e, i) => ({
      x: Math.round(offsetX + (xs[i] - minX) * scale),
      y: Math.round(offsetY + (ys[i] - minY) * scale),
      label: e.placeName ?? e.title ?? '',
    })),
  };
};

// zkrácení textu zápisku pro přehled na jedné straně: po celých slovech a s výpustkou
export const shorten = (text: string, max: number): string => {
  const clean = text.replace(/\s+/g, ' ').trim();
  if (clean.length <= max) return clean;
  const cut = clean.slice(0, max);
  const space = cut.lastIndexOf(' ');
  return `${(space > max * 0.6 ? cut.slice(0, space) : cut).replace(/[,.;:!?-]+$/, '')}…`;
};
