import React from "react";
import { WORLD_MAP_URL } from '../config/mapStyles';
import { ComposableMap, Geographies, Geography, Line, Marker, ZoomableGroup } from "react-simple-maps";
import { countryCentroids } from "../data/countryCentroids";
import { mapColors } from "../config/mapStyles";
import { routeViewport } from "../utils/geo";
import "../styles/componentsStyles/RouteMap.scss";

interface Props {
  // ISO kódy zastávek v pořadí trasy (stát se může opakovat)
  countryCodes: string[];
}

interface GeoObject {
  rsmKey: string;
  properties: { iso: string | null };
}

const ROUTE_COLOR = "#2bc3ff";

// mapa plánované trasy: zvýrazněné státy, očíslované zastávky a spojnice mezi nimi
const RouteMap: React.FC<Props> = ({ countryCodes }) => {
  const onRoute = new Set(countryCodes);
  // [délka, šířka] – pořadí, které očekává react-simple-maps
  const points = countryCodes
    .map((code) => countryCentroids[code])
    .filter(Boolean)
    .map(([lat, lng]) => [lng, lat] as [number, number]);
  const { center, zoom } = routeViewport(countryCodes);

  return (
    <div className="route-map">
      <ComposableMap projectionConfig={{ scale: 150 }} width={800} height={450}>
        {/* posouvání a zoom kolečkem jsou vypnuté, aby mapa nebránila posouvání stránky */}
        <ZoomableGroup center={center} zoom={zoom} filterZoomEvent={() => false}>
          <Geographies geography={WORLD_MAP_URL}>
            {({ geographies }: { geographies: GeoObject[] }) =>
              geographies.map((geo) => {
                const highlighted = geo.properties.iso !== null && onRoute.has(geo.properties.iso);
                const fill = highlighted ? "color-mix(in srgb, #2bc3ff 45%, transparent)" : mapColors.default;
                const style = { fill, stroke: mapColors.stroke, strokeWidth: 0.6 / zoom, outline: "none" };
                return <Geography key={geo.rsmKey} geography={geo} style={{ default: style, hover: style, pressed: style }} />;
              })
            }
          </Geographies>

          {points.slice(1).map((to, i) => (
            <Line
              key={`line-${i}`}
              from={points[i]}
              to={to}
              stroke={ROUTE_COLOR}
              strokeWidth={2.5 / zoom}
              strokeDasharray={`${6 / zoom} ${4 / zoom}`}
              strokeLinecap="round"
            />
          ))}

          {points.map((coordinates, i) => (
            <Marker key={`stop-${i}`} coordinates={coordinates}>
              {/* velikost značky nezávisí na přiblížení */}
              <g transform={`scale(${1 / zoom})`}>
                <circle r={11} fill={ROUTE_COLOR} stroke="#ffffff" strokeWidth={2} />
                <text textAnchor="middle" y={4} className="route-map-label">{i + 1}</text>
              </g>
            </Marker>
          ))}
        </ZoomableGroup>
      </ComposableMap>
    </div>
  );
};

export default RouteMap;
