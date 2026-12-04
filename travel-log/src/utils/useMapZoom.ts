import { useCallback, useState } from 'react';

export interface MapPosition {
  coordinates: [number, number];
  zoom: number;
}

interface Options {
  minZoom: number;
  maxZoom: number;
  // změna klíče (jiný stát, jiná trasa) vrátí mapu na výchozí výřez
  resetKey: string;
}

const STEP = 2;
const EPSILON = 1e-6;

/*
společné přibližování map (ZoomableGroup z react-simple-maps)
- tlačítka přiblíží / oddálí o dvojnásobek a vrátí výchozí výřez
- kolečko myši (i sevření prstů na touchpadu, které posílá Ctrl + kolečko) přibližuje k místu pod
  kurzorem; na nejmenším či největším přiblížení kolečko posouvá stránku
- na dotykovém displeji se nepřiblížená mapa táhne až dvěma prsty, aby šla stránka posouvat jedním
*/
export const useMapZoom = (start: MapPosition, { minZoom, maxZoom, resetKey }: Options) => {
  const [position, setPosition] = useState(start);
  const [shownFor, setShownFor] = useState(resetKey);
  if (shownFor !== resetKey) {
    setShownFor(resetKey);
    setPosition(start);
  }

  const zoomBy = (factor: number) =>
    setPosition((p) => ({ ...p, zoom: Math.min(maxZoom, Math.max(minZoom, p.zoom * factor)) }));

  const zoomedIn = position.zoom > start.zoom + EPSILON;
  const filterZoomEvent = useCallback((event: Event) => {
    const mouse = event as MouseEvent;
    if ((mouse.ctrlKey && event.type !== 'wheel') || mouse.button) return false;
    if (event.type.startsWith('touch') && !zoomedIn) return (event as TouchEvent).touches?.length > 1;
    return true;
  }, [zoomedIn]) as unknown as (element: SVGElement) => boolean;

  return {
    position,
    // vlastnosti pro <ZoomableGroup>
    groupProps: {
      center: position.coordinates,
      zoom: position.zoom,
      minZoom,
      maxZoom,
      onMoveEnd: (next: MapPosition) => setPosition(next),
      filterZoomEvent,
    },
    zoomIn: () => zoomBy(STEP),
    zoomOut: () => zoomBy(1 / STEP),
    reset: () => setPosition(start),
    canZoomIn: position.zoom < maxZoom - EPSILON,
    canZoomOut: position.zoom > minZoom + EPSILON,
    isStart: Math.abs(position.zoom - start.zoom) < EPSILON
      && position.coordinates[0] === start.coordinates[0] && position.coordinates[1] === start.coordinates[1],
  };
};

export type MapZoom = ReturnType<typeof useMapZoom>;
