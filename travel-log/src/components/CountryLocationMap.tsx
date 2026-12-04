import React, { useCallback, useState } from 'react';
import { WORLD_MAP_URL } from '../config/mapStyles';
import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup } from 'react-simple-maps';
import { Crosshair, Minus, Plus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import { countryCentroids } from '../data/countryCentroids';
import { mapScaleFor } from '../utils/geo';

interface Props {
  isoCode: string;
  areaKm2: number;
  capital?: { lat: number; lon: number; name: string };
}

const WIDTH = 800;
const HEIGHT = 450;
// měřítko, při kterém se do šířky mapy vejde celý svět (Mercator: obvod = 2π · měřítko)
const WORLD_SCALE = WIDTH / (2 * Math.PI);
const MAX_ZOOM = 6;
const STEP = 2;

/*
poloha státu: přiblížená mapa se zvýrazněným státem a hlavním městem
- tlačítka přiblíží / oddálí (až na celý svět) a vrátí pohled na stát; mapou jde posouvat tažením
- kolečkem myši (a sevřením prstů na touchpadu) se přibližuje k místu pod kurzorem; na nejmenším
  či největším přiblížení kolečko posouvá stránku; na dotykovém displeji se nepřiblížená mapa táhne
  až dvěma prsty, aby šla stránka posouvat
*/
const CountryLocationMap: React.FC<Props> = ({ isoCode, areaKm2, capital }) => {
  const { t } = useLanguage();
  const centroid = countryCentroids[isoCode] ?? [capital?.lat ?? 0, capital?.lon ?? 0];
  const [lat, lon] = centroid;
  const scale = mapScaleFor(areaKm2, lat);
  const minZoom = Math.min(1, WORLD_SCALE / scale);
  const start = { coordinates: [lon, lat] as [number, number], zoom: 1 };
  const [position, setPosition] = useState(start);
  // jiný stát (přechod mezi detaily) začíná znovu na svém výřezu
  const [shownFor, setShownFor] = useState(isoCode);
  if (shownFor !== isoCode) {
    setShownFor(isoCode);
    setPosition(start);
  }

  const zoomBy = (factor: number) =>
    setPosition((p) => ({ ...p, zoom: Math.min(MAX_ZOOM, Math.max(minZoom, p.zoom * factor)) }));
  const isStart = position.zoom === 1 && position.coordinates[0] === lon && position.coordinates[1] === lat;

  const filterZoomEvent = useCallback((event: Event) => {
    const mouse = event as MouseEvent;
    // Ctrl + kolečko posílá touchpad při sevření prstů – i to přibližuje mapu (jako výchozí filtr knihovny)
    if ((mouse.ctrlKey && event.type !== 'wheel') || mouse.button) return false;
    if (event.type.startsWith('touch') && position.zoom <= 1) return (event as TouchEvent).touches?.length > 1;
    return true;
  }, [position.zoom]) as unknown as (element: SVGElement) => boolean;

  // čáry a značka hlavního města mají při přiblížení i oddálení stále stejnou velikost
  const k = 1 / position.zoom;

  return (
    <div className="country-location-map">
      <ComposableMap width={WIDTH} height={HEIGHT} projection="geoMercator"
                     projectionConfig={{ center: [lon, lat], scale }}>
        <ZoomableGroup center={position.coordinates} zoom={position.zoom} minZoom={minZoom} maxZoom={MAX_ZOOM}
                       onMoveEnd={(next: { coordinates: [number, number]; zoom: number }) => setPosition(next)}
                       filterZoomEvent={filterZoomEvent}>
          <Geographies geography={WORLD_MAP_URL}>
            {({ geographies }) => geographies.map((geo) => {
              const current = geo.properties.iso === isoCode;
              const fill = current ? 'var(--map-country-visited)' : 'var(--map-country-default)';
              const style = { fill, stroke: 'var(--map-country-stroke)', strokeWidth: (current ? 1 : 0.6) * k, outline: 'none' };
              return <Geography key={geo.rsmKey} geography={geo} style={{ default: style, hover: style, pressed: style }} />;
            })}
          </Geographies>
          {capital && (
            <Marker coordinates={[capital.lon, capital.lat]}>
              <g transform={`scale(${k})`}>
                <circle r={10} className="capital-pulse" />
                <circle r={5} className="capital-dot" />
                <text y={-14} textAnchor="middle" className="capital-label">{capital.name}</text>
              </g>
            </Marker>
          )}
        </ZoomableGroup>
      </ComposableMap>

      <div className="map-controls">
        <button type="button" onClick={() => zoomBy(STEP)} aria-label={t('map.zoom_in')} disabled={position.zoom >= MAX_ZOOM}>
          <Plus size={18} />
        </button>
        <button type="button" onClick={() => zoomBy(1 / STEP)} aria-label={t('map.zoom_out')} disabled={position.zoom <= minZoom + 1e-6}>
          <Minus size={18} />
        </button>
        <button type="button" onClick={() => setPosition(start)} aria-label={t('map.reset_country')} title={t('map.reset_country')}
                disabled={isStart}>
          <Crosshair size={16} />
        </button>
      </div>
    </div>
  );
};

export default CountryLocationMap;
