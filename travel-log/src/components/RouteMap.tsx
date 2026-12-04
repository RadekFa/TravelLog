import React from "react";
import { WORLD_MAP_URL } from '../config/mapStyles';
import { ComposableMap, Geographies, Geography, Line, Marker, ZoomableGroup } from "react-simple-maps";
import { useLanguage } from "../context/LanguageContext";
import { countryCentroids } from "../data/countryCentroids";
import { mapColors } from "../config/mapStyles";
import { routeViewport } from "../utils/geo";
import { useMapZoom } from "../utils/useMapZoom";
import MapZoomControls from "./MapZoomControls";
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
// nejvyšší přiblížení: aspoň 16×, a vždy ještě 4× víc než výchozí výřez trasy
const MAX_ZOOM = 16;

/*
mapa plánované trasy: zvýrazněné státy, očíslované zastávky a spojnice mezi nimi
- výchozí výřez obepne celou trasu; přibližuje se tlačítky, kolečkem myši i tažením (useMapZoom)
- po změně zastávek se mapa vrátí na výřez nové trasy
*/
const RouteMap: React.FC<Props> = ({ countryCodes }) => {
  const { t } = useLanguage();
  const onRoute = new Set(countryCodes);
  // [délka, šířka] – pořadí, které očekává react-simple-maps
  const points = countryCodes
    .map((code) => countryCentroids[code])
    .filter(Boolean)
    .map(([lat, lng]) => [lng, lat] as [number, number]);
  const { center, zoom: startZoom } = routeViewport(countryCodes);
  const zoom = useMapZoom({ coordinates: center, zoom: startZoom },
    { minZoom: 1, maxZoom: Math.max(MAX_ZOOM, startZoom * 4), resetKey: countryCodes.join(",") });
  // čáry a značky mají při přiblížení stále stejnou velikost
  const k = 1 / zoom.position.zoom;

  return (
    <div className="route-map">
      <ComposableMap projectionConfig={{ scale: 150 }} width={800} height={450}>
        <ZoomableGroup {...zoom.groupProps}>
          <Geographies geography={WORLD_MAP_URL}>
            {({ geographies }: { geographies: GeoObject[] }) =>
              geographies.map((geo) => {
                const highlighted = geo.properties.iso !== null && onRoute.has(geo.properties.iso);
                const fill = highlighted ? "color-mix(in srgb, #2bc3ff 45%, transparent)" : mapColors.default;
                const style = { fill, stroke: mapColors.stroke, strokeWidth: 0.6 * k, outline: "none" };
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
              strokeWidth={2.5 * k}
              strokeDasharray={`${6 * k} ${4 * k}`}
              strokeLinecap="round"
            />
          ))}

          {points.map((coordinates, i) => (
            <Marker key={`stop-${i}`} coordinates={coordinates}>
              <g transform={`scale(${k})`}>
                <circle r={11} fill={ROUTE_COLOR} stroke="#ffffff" strokeWidth={2} />
                <text textAnchor="middle" y={4} className="route-map-label">{i + 1}</text>
              </g>
            </Marker>
          ))}
        </ZoomableGroup>
      </ComposableMap>

      <MapZoomControls zoom={zoom} resetLabel={t("map.reset_route")} />
    </div>
  );
};

export default RouteMap;
