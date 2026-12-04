import React from 'react';
import { Crosshair, Minus, Plus } from 'lucide-react';
import { useLanguage } from '../context/LanguageContext';
import type { MapZoom } from '../utils/useMapZoom';

interface Props {
  zoom: MapZoom;
  // popisek tlačítka, které vrátí výchozí výřez (např. „Zpět na stát“)
  resetLabel: string;
}

// tlačítka přiblížení v rohu mapy
const MapZoomControls: React.FC<Props> = ({ zoom, resetLabel }) => {
  const { t } = useLanguage();
  return (
    <div className="map-controls">
      <button type="button" onClick={zoom.zoomIn} aria-label={t('map.zoom_in')} disabled={!zoom.canZoomIn}>
        <Plus size={18} />
      </button>
      <button type="button" onClick={zoom.zoomOut} aria-label={t('map.zoom_out')} disabled={!zoom.canZoomOut}>
        <Minus size={18} />
      </button>
      <button type="button" onClick={zoom.reset} aria-label={resetLabel} title={resetLabel} disabled={zoom.isStart}>
        <Crosshair size={16} />
      </button>
    </div>
  );
};

export default MapZoomControls;
