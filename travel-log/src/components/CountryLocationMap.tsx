import React from 'react';
import { WORLD_MAP_URL } from '../config/mapStyles';
import { ComposableMap, Geographies, Geography, Marker } from 'react-simple-maps';
import { countryCentroids } from '../data/countryCentroids';
import { mapScaleFor } from '../utils/geo';

interface Props {
  isoCode: string;
  areaKm2: number;
  capital?: { lat: number; lon: number; name: string };
}

const WIDTH = 800;
const HEIGHT = 450;

// poloha státu: přiblížená mapa se zvýrazněným státem a hlavním městem
const CountryLocationMap: React.FC<Props> = ({ isoCode, areaKm2, capital }) => {
  const centroid = countryCentroids[isoCode] ?? [capital?.lat ?? 0, capital?.lon ?? 0];
  const [lat, lon] = centroid;
  const scale = mapScaleFor(areaKm2, lat);

  return (
    <div className="country-location-map">
      <ComposableMap width={WIDTH} height={HEIGHT} projection="geoMercator"
                     projectionConfig={{ center: [lon, lat], scale }}>
        <Geographies geography={WORLD_MAP_URL}>
          {({ geographies }) => geographies.map((geo) => {
            const current = geo.properties.iso === isoCode;
            const fill = current ? 'var(--map-country-visited)' : 'var(--map-country-default)';
            const style = { fill, stroke: 'var(--map-country-stroke)', strokeWidth: current ? 1 : 0.6, outline: 'none' };
            return <Geography key={geo.rsmKey} geography={geo} style={{ default: style, hover: style, pressed: style }} />;
          })}
        </Geographies>
        {capital && (
          <Marker coordinates={[capital.lon, capital.lat]}>
            <circle r={10} className="capital-pulse" />
            <circle r={5} className="capital-dot" />
            <text y={-14} textAnchor="middle" className="capital-label">{capital.name}</text>
          </Marker>
        )}
      </ComposableMap>
    </div>
  );
};

export default CountryLocationMap;
