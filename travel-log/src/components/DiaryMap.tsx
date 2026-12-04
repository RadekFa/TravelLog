import React, { useEffect, useMemo, useRef, useState } from 'react';
import { ComposableMap, Geographies, Geography, Line, Marker, ZoomableGroup } from 'react-simple-maps';
import { WORLD_MAP_URL } from '../config/mapStyles';
import { useLanguage } from '../context/LanguageContext';
import { countryCentroids } from '../data/countryCentroids';
import { mapScaleFor } from '../utils/geo';
import type { DiaryStop } from '../utils/diary';
import { placeLabels } from '../utils/mapLabels';
import { useMapZoom } from '../utils/useMapZoom';
import MapZoomControls from './MapZoomControls';

interface Props {
  isoCode: string;
  areaKm2?: number;
  stops: DiaryStop[];
  activeOrder?: number | null;
  onSelect?: (stop: DiaryStop) => void;
}

const WIDTH = 800;
const HEIGHT = 380;
// měřítko, při kterém se do šířky mapy vejde celý svět (Mercator: obvod = 2π · měřítko)
const WORLD_SCALE = WIDTH / (2 * Math.PI);
const MAX_ZOOM = 8;
const toRad = (deg: number) => (deg * Math.PI) / 180;
const mercatorY = (lat: number) => Math.log(Math.tan(Math.PI / 4 + toRad(lat) / 2));

// výřez mapy: celý stát, a pokud jsou města blízko sebe, přiblížení na ně (nejvýš 2,5× víc než stát – podrobnější přiblížení by ukázalo hrubé obrysy mapy)
const viewport = (isoCode: string, areaKm2: number | undefined, stops: DiaryStop[]) => {
  const [cLat, cLon] = countryCentroids[isoCode] ?? [stops[0]?.lat ?? 0, stops[0]?.lon ?? 0];
  const countryScale = mapScaleFor(areaKm2 ?? 100_000, cLat);
  if (stops.length < 2) return { center: [cLon, cLat] as [number, number], scale: countryScale };

  const lats = stops.map((s) => s.lat);
  const lons = stops.map((s) => s.lon);
  const lonSpan = toRad(Math.max(...lons) - Math.min(...lons));
  const ySpan = mercatorY(Math.max(...lats)) - mercatorY(Math.min(...lats));
  // města zaberou nejvýš 60 % šířky i výšky mapy
  const fit = Math.min(lonSpan > 0 ? (WIDTH * 0.6) / lonSpan : Infinity, ySpan > 0 ? (HEIGHT * 0.6) / ySpan : Infinity);
  return {
    center: [(Math.max(...lons) + Math.min(...lons)) / 2, (Math.max(...lats) + Math.min(...lats)) / 2] as [number, number],
    scale: Math.min(fit, countryScale * 2.5),
  };
};

// místo na mapě: jeden špendlík i při opakované návštěvě (např. návrat do výchozího města)
interface Place {
  name: string;
  lat: number;
  lon: number;
  stops: DiaryStop[];
}

const groupPlaces = (stops: DiaryStop[]): Place[] => {
  const places = new Map<string, Place>();
  for (const stop of stops) {
    const key = stop.name.trim().toLocaleLowerCase();
    const place = places.get(key) ?? { name: stop.name, lat: stop.lat, lon: stop.lon, stops: [] };
    place.stops.push(stop);
    places.set(key, place);
  }
  return [...places.values()];
};

// poloha bodu ve výřezu mapy – stejná projekce, jakou kreslí react-simple-maps (geoMercator se středem a měřítkem)
const project = (lon: number, lat: number, center: [number, number], scale: number) => ({
  x: WIDTH / 2 + scale * (toRad(lon) - toRad(center[0])),
  y: HEIGHT / 2 - scale * (mercatorY(lat) - mercatorY(center[1])),
});

const pinRadius = (numbers: string) => 11 + Math.max(0, numbers.length - 1) * 3;

// na úzké obrazovce se mapa zmenší, proto se špendlíky a popisky úměrně zvětší (až 2,2×)
const usePinScale = () => {
  const ref = useRef<HTMLDivElement>(null);
  const [scale, setScale] = useState(1);
  useEffect(() => {
    const element = ref.current;
    if (!element || typeof ResizeObserver === 'undefined') return;
    const observer = new ResizeObserver(([entry]) => {
      const width = entry.contentRect.width;
      if (width > 0) setScale(Math.min(2.2, Math.max(1, (WIDTH * 0.75) / width)));
    });
    observer.observe(element);
    return () => observer.disconnect();
  }, []);
  return [ref, scale] as const;
};

/*
mapa cesty z deníku: očíslovaná města v pořadí návštěvy spojená trasou
- přibližuje se tlačítky, kolečkem myši i tažením (useMapZoom); oddálit jde až na celý svět
- špendlíky, popisky i čáry mají při přiblížení stále stejnou velikost (proměnná --map-k ve stylech)
*/
const DiaryMap: React.FC<Props> = ({ isoCode, areaKm2, stops, activeOrder, onSelect }) => {
  const { t } = useLanguage();
  const [wrapperRef, pinScale] = usePinScale();
  const { center, scale } = useMemo(() => viewport(isoCode, areaKm2, stops), [isoCode, areaKm2, stops]);
  const zoom = useMapZoom({ coordinates: center, zoom: 1 },
    { minZoom: Math.min(1, WORLD_SCALE / scale), maxZoom: MAX_ZOOM, resetKey: `${isoCode}:${center.join(',')}:${scale}` });
  const { coordinates: viewCenter, zoom: viewZoom } = zoom.position;
  const places = useMemo(() => groupPlaces(stops), [stops]);
  // popisky se rozmístí tak, aby se blízká města nepřekrývala – podle aktuálního výřezu, takže se po přiblížení rozvolní
  const labels = useMemo(() => placeLabels(places.map((place) => ({
    ...project(place.lon, place.lat, viewCenter, scale * viewZoom),
    radius: pinRadius(place.stops.map((s) => s.order).join('·')),
    text: place.name,
  })), WIDTH, HEIGHT, pinScale), [places, viewCenter, viewZoom, scale, pinScale]);
  const path = stops.map((s) => [s.lon, s.lat] as [number, number]);
  const k = 1 / viewZoom;
  // při oddálení pod výchozí výřez by se názvy měst překrývaly – zůstanou jen očíslované špendlíky
  const showLabels = viewZoom >= 1 - 1e-6;

  return (
    <div className="diary-map" ref={wrapperRef} style={{ '--map-k': k } as React.CSSProperties}>
      <ComposableMap width={WIDTH} height={HEIGHT} projection="geoMercator" projectionConfig={{ center, scale }}>
        <ZoomableGroup {...zoom.groupProps}>
          <Geographies geography={WORLD_MAP_URL}>
            {({ geographies }) => geographies.map((geo) => {
              const current = geo.properties.iso === isoCode;
              return <Geography key={geo.rsmKey} geography={geo} className={`diary-country${current ? ' current' : ''}`} />;
            })}
          </Geographies>

          {path.length > 1 && (
            <>
              <Line coordinates={path} className="diary-route-shadow" />
              <Line coordinates={path} className="diary-route-line" />
            </>
          )}

          {places.map((place, index) => {
            const first = place.stops[0];
            const numbers = place.stops.map((s) => s.order).join('·');
            // širší špendlík pro více čísel
            const radius = pinRadius(numbers);
            const label = labels[index];
            return (
              <Marker key={place.name} coordinates={[place.lon, place.lat]}>
                <g transform={`scale(${pinScale * k})`}>
                <g className={`diary-pin${place.stops.some((s) => s.order === activeOrder) ? ' active' : ''}`}
                   style={{ animationDelay: `${first.order * 0.12}s` }}
                   onClick={() => onSelect?.(first)} role="button" tabIndex={0} aria-label={place.name}
                   onKeyDown={(e) => { if (e.key === 'Enter') onSelect?.(first); }}>
                  <rect x={-radius - 3} y={-14} width={(radius + 3) * 2} height={28} rx={14} className="diary-pin-halo" />
                  <rect x={-radius} y={-11} width={radius * 2} height={22} rx={11} className="diary-pin-dot" />
                  <text className="diary-pin-number" textAnchor="middle" dy="0.35em">{numbers}</text>
                  {showLabels && <text className="diary-pin-label" textAnchor={label.anchor} x={label.x} y={label.y}>{place.name}</text>}
                </g>
                </g>
              </Marker>
            );
          })}
        </ZoomableGroup>
      </ComposableMap>

      <MapZoomControls zoom={zoom} resetLabel={t('map.reset_route')} />
    </div>
  );
};

export default DiaryMap;
