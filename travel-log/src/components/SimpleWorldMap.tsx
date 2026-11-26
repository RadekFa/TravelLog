import React from 'react';
import { useNavigate } from 'react-router-dom';
import { ComposableMap, Geographies, Geography } from 'react-simple-maps';
import '../styles/componentsStyles/SimpleWorldMap.scss';
import { getGeographyStyle } from '../config/mapStyles';
import { useTrips } from '../context/TripContext';
import { useLanguage } from '../context/LanguageContext';
import { translationsData } from '../data/translations';

interface GeoObject {
    rsmKey: string;
    properties: {
        iso: string | null; // ISO kód státu malými písmeny (stejný jako countries.iso_code v DB)
        name: string;
    };
}

// zjednodušené hranice států bez Antarktidy, upravené z Natural Earth
const geoUrl = '/world.geo.json';

// státy z číselníku aplikace; jen ty mají stránku s detailem (mapa obsahuje i závislá území)
const KNOWN_COUNTRIES = new Set(Object.keys(translationsData.en.countries));

interface Props {
    // navštívené státy jiného cestovatele; bez zadání se zobrazí cesty přihlášeného uživatele
    visitedCodes?: Set<string>;
}

const SimpleWorldMap: React.FC<Props> = ({ visitedCodes: otherVisited }) => {
    const { trips } = useTrips();
    const { t } = useLanguage();
    const navigate = useNavigate();

    // stát je navštívený, pokud jeho ISO kód odpovídá některé z cest
    const visitedCodes = otherVisited ?? new Set(trips.map(trip => trip.country.isoCode));

    return (
        <div className="simple-map-wrapper">
            <ComposableMap viewBox="70 80 740 400" projectionConfig={{ scale: 160 }}>
                <Geographies geography={geoUrl}>
                    {({ geographies }: { geographies: GeoObject[] }) =>
                        geographies.map((geo) => {
                            const iso = geo.properties.iso;
                            const style = getGeographyStyle(iso !== null && visitedCodes.has(iso));
                            if (iso === null || !KNOWN_COUNTRIES.has(iso)) {
                                return <Geography key={geo.rsmKey} geography={geo} style={style} />;
                            }

                            // kliknutím (nebo Enterem) se otevře detail státu
                            const openDetail = () => navigate(`/country/${iso}`);
                            return (
                                <Geography
                                    key={geo.rsmKey}
                                    geography={geo}
                                    role="link"
                                    tabIndex={0}
                                    aria-label={t(`countries.${iso}`)}
                                    onClick={openDetail}
                                    onKeyDown={(e: React.KeyboardEvent) => { if (e.key === 'Enter') openDetail(); }}
                                    style={{
                                        default: { ...style.default, cursor: 'pointer' },
                                        hover: { ...style.hover, cursor: 'pointer', opacity: 0.75 },
                                        pressed: { ...style.pressed, cursor: 'pointer', opacity: 0.6 },
                                    }}
                                >
                                    <title>{t(`countries.${iso}`)}</title>
                                </Geography>
                            );
                        })
                    }
                </Geographies>
            </ComposableMap>
        </div>
    );
};

export default SimpleWorldMap;
