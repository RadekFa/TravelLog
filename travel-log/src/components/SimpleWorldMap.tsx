import React, { useCallback, useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import { useNavigate } from 'react-router-dom';
import { ComposableMap, Geographies, Geography, Marker, ZoomableGroup } from 'react-simple-maps';
import { Maximize2, Minus, Plus, RotateCcw, X } from 'lucide-react';
import '../styles/componentsStyles/SimpleWorldMap.scss';
import { getGeographyStyle, WORLD_MAP_URL } from '../config/mapStyles';
import { useTrips } from '../context/TripContext';
import { useSettings } from '../context/SettingsContext';
import { useWishlist } from '../context/WishlistContext';
import { useLanguage } from '../context/LanguageContext';
import { baseTranslations } from '../data/translations';
import { countryCentroids } from '../data/countryCentroids';
import { plannedTrips, startedTrips } from '../utils/tripStatus';

interface GeoObject {
    rsmKey: string;
    properties: {
        iso: string | null; // ISO kód státu malými písmeny (stejný jako countries.iso_code v DB)
        name: string;
    };
}

// státy z číselníku aplikace; jen ty mají stránku s detailem (mapa obsahuje i závislá území)
const KNOWN_COUNTRIES = new Set(Object.keys(baseTranslations.countries));

// malé státy, na které se ve světové mapě nedá trefit – dostanou klikací bod
const MICROSTATES = ['va', 'mc', 'sm', 'li', 'ad', 'mt', 'sg', 'bh', 'mv', 'sc', 'km', 'mu', 'st', 'cv', 'ag', 'kn',
    'lc', 'vc', 'gd', 'dm', 'bb', 'to', 'ws', 'ki', 'fm', 'mh', 'pw', 'nr', 'tv', 'lu', 'bn', 'tl'];

const MIN_ZOOM = 1;
const MAX_ZOOM = 12;
const START = { coordinates: [0, 0] as [number, number], zoom: 1 };

interface Props {
    // navštívené státy jiného cestovatele; bez zadání se zobrazí cesty přihlášeného uživatele
    visitedCodes?: Set<string>;
    // tlačítko pro zobrazení přes celou obrazovku
    expandable?: boolean;
    fullscreen?: boolean;
}

const SimpleWorldMap: React.FC<Props> = ({ visitedCodes: otherVisited, expandable = false, fullscreen = false }) => {
    const { trips } = useTrips();
    const { settings } = useSettings();
    const { codes: wishCodes } = useWishlist();
    const { t } = useLanguage();
    const navigate = useNavigate();
    const [position, setPosition] = useState(START);
    const zoomLevel = position.zoom;
    const [expanded, setExpanded] = useState(false);

    // stát je navštívený, pokud do něj vede cesta, která už začala; naplánované cesty mají vlastní barvu
    const visitedCodes = otherVisited ?? new Set(startedTrips(trips).map(trip => trip.country.isoCode));
    const plannedCodes = otherVisited ? new Set<string>() : new Set(plannedTrips(trips).map(trip => trip.country.isoCode));
    // domov se ukazuje jen na vlastní mapě
    const home = otherVisited ? null : settings.homeCountry;
    // seznam přání se také ukazuje jen na vlastní mapě (šrafovaně)
    const wished = otherVisited ? new Set<string>() : wishCodes;

    const zoomBy = (factor: number) =>
        setPosition((p) => ({ ...p, zoom: Math.min(MAX_ZOOM, Math.max(MIN_ZOOM, p.zoom * factor)) }));

    const openDetail = (iso: string) => navigate(`/country/${iso}`);

    const styleFor = (iso: string | null, clickable: boolean) => {
        const base = getGeographyStyle(iso !== null && visitedCodes.has(iso), iso !== null && iso === home,
            iso !== null && wished.has(iso), iso !== null && plannedCodes.has(iso));
        // hranice zůstávají při přiblížení stejně tenké
        const strokeWidth = 1 / position.zoom;
        if (!clickable) {
            return { default: { ...base.default, strokeWidth }, hover: { ...base.hover, strokeWidth }, pressed: { ...base.pressed, strokeWidth } };
        }
        return {
            default: { ...base.default, strokeWidth, cursor: 'pointer' },
            hover: { ...base.hover, strokeWidth, cursor: 'pointer', opacity: 0.75 },
            pressed: { ...base.pressed, strokeWidth, cursor: 'pointer', opacity: 0.6 },
        };
    };

    // kolečko myši mapu přibližuje i ve zmenšené verzi;
    // na dotykovém displeji se nepřiblížená mapa nedá táhnout jedním prstem, aby šla stránka posouvat
    // (knihovna předává událost, typy v @types/react-simple-maps uvádějí chybně SVG prvek)
    const filterZoomEvent = useCallback((event: Event) => {
        const mouse = event as MouseEvent;
        // stejně jako výchozí filtr knihovny: Ctrl + kolečko (sevření prstů na touchpadu) přibližuje mapu
        if ((mouse.ctrlKey && event.type !== 'wheel') || mouse.button) return false;
        if (fullscreen) return true;
        if (event.type.startsWith('touch') && zoomLevel <= 1) return (event as TouchEvent).touches?.length > 1;
        return true;
    }, [fullscreen, zoomLevel]) as unknown as (element: SVGElement) => boolean;

    const dotRadius = 3.2 / Math.sqrt(position.zoom);

    return (
        <div className={`simple-map-wrapper${fullscreen ? ' fullscreen' : ''}`}>
            <ComposableMap viewBox="70 80 740 400" projectionConfig={{ scale: 160 }}>
                <defs>
                    <pattern id="map-wish-pattern" patternUnits="userSpaceOnUse" width="3" height="3" patternTransform="rotate(45)">
                        <rect width="3" height="3" fill="var(--map-country-default)" />
                        <rect width="1.3" height="3" fill="var(--map-country-visited)" />
                    </pattern>
                </defs>
                <ZoomableGroup center={position.coordinates} zoom={position.zoom} minZoom={MIN_ZOOM} maxZoom={MAX_ZOOM}
                               onMoveEnd={(next: { coordinates: [number, number]; zoom: number }) => setPosition(next)}
                               filterZoomEvent={filterZoomEvent}>
                    <Geographies geography={WORLD_MAP_URL}>
                        {({ geographies }: { geographies: GeoObject[] }) =>
                            geographies.map((geo) => {
                                const iso = geo.properties.iso;
                                if (iso === null || !KNOWN_COUNTRIES.has(iso)) {
                                    return <Geography key={geo.rsmKey} geography={geo} style={styleFor(iso, false)} />;
                                }
                                // kliknutím (nebo Enterem) se otevře detail státu
                                return (
                                    <Geography
                                        key={geo.rsmKey}
                                        geography={geo}
                                        role="link"
                                        tabIndex={0}
                                        aria-label={t(`countries.${iso}`)}
                                        onClick={() => openDetail(iso)}
                                        onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') openDetail(iso); }}
                                        style={styleFor(iso, true)}
                                    >
                                        <title>{t(`countries.${iso}`)}</title>
                                    </Geography>
                                );
                            })
                        }
                    </Geographies>

                    {MICROSTATES.filter((iso) => countryCentroids[iso]).map((iso) => {
                        const [lat, lon] = countryCentroids[iso];
                        const state = iso === home ? 'home' : visitedCodes.has(iso) ? 'visited' : plannedCodes.has(iso) ? 'planned' : wished.has(iso) ? 'wish' : 'default';
                        return (
                            <Marker key={iso} coordinates={[lon, lat]} onClick={() => openDetail(iso)}>
                                <circle r={dotRadius} className={`map-dot map-dot-${state}`} strokeWidth={0.8 / position.zoom}>
                                    <title>{t(`countries.${iso}`)}</title>
                                </circle>
                            </Marker>
                        );
                    })}

                    {home && countryCentroids[home] && (
                        <Marker coordinates={[countryCentroids[home][1], countryCentroids[home][0]]}>
                            <g className="map-home-pin" transform={`scale(${1 / Math.sqrt(position.zoom)})`}>
                                <circle r={8} />
                                <path d="M-4 0.5 0-3.5 4 0.5M-2.6-0.8v4.3h5.2v-4.3" />
                                <title>{t('home.on_map')}</title>
                            </g>
                        </Marker>
                    )}
                </ZoomableGroup>
            </ComposableMap>

            <div className="map-controls">
                <button type="button" onClick={() => zoomBy(1.6)} aria-label={t('map.zoom_in')} disabled={position.zoom >= MAX_ZOOM}><Plus size={18} /></button>
                <button type="button" onClick={() => zoomBy(1 / 1.6)} aria-label={t('map.zoom_out')} disabled={position.zoom <= MIN_ZOOM}><Minus size={18} /></button>
                <button type="button" onClick={() => setPosition(START)} aria-label={t('map.reset')}
                        disabled={position.zoom === 1 && position.coordinates[0] === 0 && position.coordinates[1] === 0}>
                    <RotateCcw size={16} />
                </button>
                {expandable && (
                    <button type="button" onClick={() => setExpanded(true)} aria-label={t('map.fullscreen')}><Maximize2 size={16} /></button>
                )}
            </div>

            {expanded && <MapFullscreen onClose={() => setExpanded(false)} visitedCount={visitedCodes.size} hasHome={!!home}
                                        wishCount={[...wished].filter((code) => !visitedCodes.has(code)).length}
                                        plannedCount={[...plannedCodes].filter((code) => !visitedCodes.has(code)).length} />}
        </div>
    );
};

// mapa přes celou obrazovku s legendou
const MapFullscreen: React.FC<{ onClose: () => void; visitedCount: number; hasHome: boolean; wishCount: number; plannedCount: number }> = ({ onClose, visitedCount, hasHome, wishCount, plannedCount }) => {
    const { t } = useLanguage();

    useEffect(() => {
        const onKey = (e: KeyboardEvent) => { if (e.key === 'Escape') onClose(); };
        document.addEventListener('keydown', onKey);
        const overflow = document.body.style.overflow;
        document.body.style.overflow = 'hidden';
        return () => {
            document.removeEventListener('keydown', onKey);
            document.body.style.overflow = overflow;
        };
    }, [onClose]);

    return createPortal(
        <div className="map-fullscreen" role="dialog" aria-modal="true" aria-label={t('main_page.map_title')}>
            <header className="map-fullscreen-header">
                <div>
                    <h2>{t('main_page.map_title')}</h2>
                    <MapLegendChips visitedCount={visitedCount} hasHome={hasHome} wishCount={wishCount} plannedCount={plannedCount} />
                </div>
                <button type="button" className="icon-btn" onClick={onClose} aria-label={t('map.close')}><X size={20} /></button>
            </header>
            <SimpleWorldMap fullscreen />
        </div>,
        document.body
    );
};

// legenda barev mapy
export const MapLegendChips: React.FC<{ visitedCount: number; hasHome: boolean; wishCount?: number; plannedCount?: number }> = ({ visitedCount, hasHome, wishCount = 0, plannedCount = 0 }) => {
    const { t, plural } = useLanguage();
    return (
        <div className="map-legend-chips">
            <span><i className="swatch visited" /> {plural('map.visited_count', visitedCount)}</span>
            {hasHome && <span><i className="swatch home" /> {t('home.on_map')}</span>}
            {plannedCount > 0 && <span><i className="swatch planned" /> {plural('planned.map_count', plannedCount)}</span>}
            {wishCount > 0 && <span><i className="swatch wish" /> {plural('wishlist.map_count', wishCount)}</span>}
            <span><i className="swatch default" /> {t('map.not_visited')}</span>
        </div>
    );
};

export default SimpleWorldMap;
