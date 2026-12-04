import React from 'react';
import { WORLD_MAP_URL } from '../config/mapStyles';
import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup } from 'react-simple-maps';
import { useLanguage } from '../context/LanguageContext';
import { countryCentroids } from '../data/countryCentroids';
import { mapScaleFor } from '../utils/geo';
import { useMapZoom } from '../utils/useMapZoom';
import MapZoomControls from './MapZoomControls';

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

/*
poloha státu: přiblížená mapa se zvýrazněným státem a hlavním městem
- přibližuje se tlačítky, kolečkem myši i tažením (useMapZoom); oddálit jde až na celý svět
*/
const CountryLocationMap: React.FC<Props> = ({ isoCode, areaKm2, capital }) => {
  const { t } = useLanguage();
  const centroid = countryCentroids[isoCode] ?? [capital?.lat ?? 0, capital?.lon ?? 0];
  const [lat, lon] = centroid;
  const scale = mapScaleFor(areaKm2, lat);
  const zoom = useMapZoom({ coordinates: [lon, lat], zoom: 1 },
    { minZoom: Math.min(1, WORLD_SCALE / scale), maxZoom: MAX_ZOOM, resetKey: isoCode });

  // čáry a značka hlavního města mají při přiblížení i oddálení stále stejnou velikost
  const k = 1 / zoom.position.zoom;

  return (
    <div className="country-location-map">
      <ComposableMap width={WIDTH} height={HEIGHT} projection="geoMercator"
                     projectionConfig={{ center: [lon, lat], scale }}>
        <ZoomableGroup {...zoom.groupProps}>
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

      <MapZoomControls zoom={zoom} resetLabel={t('map.reset_country')} />
    </div>
  );
};

export default CountryLocationMap;
