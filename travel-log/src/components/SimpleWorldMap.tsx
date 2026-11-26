import React from 'react';
import { ComposableMap, Geographies, Geography } from 'react-simple-maps';
import '../styles/componentsStyles/SimpleWorldMap.scss';
import { getGeographyStyle } from '../config/mapStyles';
import { useTrips } from '../context/TripContext';

interface GeoObject {
    rsmKey: string;
    properties: {
        iso: string | null; // ISO kód státu malými písmeny (stejný jako countries.iso_code v DB)
        name: string;
    };
}

// zjednodušené hranice států bez Antarktidy, upravené z Natural Earth
const geoUrl = '/world.geo.json';

interface Props {
    // navštívené státy jiného cestovatele; bez zadání se zobrazí cesty přihlášeného uživatele
    visitedCodes?: Set<string>;
}

const SimpleWorldMap: React.FC<Props> = ({ visitedCodes: otherVisited }) => {
    const { trips } = useTrips();

    // stát je navštívený, pokud jeho ISO kód odpovídá některé z cest
    const visitedCodes = otherVisited ?? new Set(trips.map(trip => trip.country.isoCode));

    return (
        <div className="simple-map-wrapper">
            <ComposableMap viewBox="70 80 740 400" projectionConfig={{ scale: 160 }}>
                <Geographies geography={geoUrl}>
                    {({ geographies }: { geographies: GeoObject[] }) =>
                        geographies.map((geo) => (
                            <Geography
                                key={geo.rsmKey}
                                geography={geo}
                                style={getGeographyStyle(geo.properties.iso !== null && visitedCodes.has(geo.properties.iso))}
                            />
                        ))
                    }
                </Geographies>
            </ComposableMap>
        </div>
    );
};

export default SimpleWorldMap;
