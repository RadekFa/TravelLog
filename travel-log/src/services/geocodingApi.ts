// Vyhledání měst a míst pro deník cesty přes Open-Meteo Geocoding API
// (stejný poskytovatel jako počasí: zdarma, bez klíče, volá se přímo z prohlížeče).
// Do databáze se ukládá jen vybraný název a souřadnice.

export interface PlaceSuggestion {
  id: number;
  name: string;
  region: string | null;   // kraj / provincie pro rozlišení stejných názvů
  latitude: number;
  longitude: number;
}

interface GeocodingResult {
  id: number;
  name: string;
  latitude: number;
  longitude: number;
  country_code?: string;
  admin1?: string;
}

const GEOCODING_URL = 'https://geocoding-api.open-meteo.com/v1/search';

// místa daného státu odpovídající textu (nejvýše 6, seřazená podle významu)
export const searchPlaces = async (query: string, countryCode: string, lang: string, signal?: AbortSignal): Promise<PlaceSuggestion[]> => {
  const name = query.trim();
  if (name.length < 2) return [];
  const params = new URLSearchParams({
    name, count: '10', language: lang, format: 'json', countryCode: countryCode.toUpperCase(),
  });
  const response = await fetch(`${GEOCODING_URL}?${params}`, { signal });
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  const data: { results?: GeocodingResult[] } = await response.json();
  return (data.results ?? [])
    // API filtr podle státu je jen doporučení, proto se výsledky ještě ověří
    .filter((r) => r.country_code?.toLowerCase() === countryCode.toLowerCase())
    .slice(0, 6)
    .map((r) => ({
      id: r.id,
      name: r.name,
      region: r.admin1 && r.admin1 !== r.name ? r.admin1 : null,
      latitude: Math.round(r.latitude * 1e6) / 1e6,
      longitude: Math.round(r.longitude * 1e6) / 1e6,
    }));
};
