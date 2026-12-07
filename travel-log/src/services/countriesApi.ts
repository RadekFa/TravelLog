// Číselník států ze serveru – je pro všechny stejný, takže se načte jednou za běh aplikace.
import { API_URL } from '../config/api';

export interface Country {
  isoCode: string;
  continent: string;
  population: number;
  areaKm2: number;
  currencyCode: string;
}

// počet států v aplikaci (než se číselník načte nebo když se nenačte)
export const TOTAL_COUNTRIES = 196;

let cache: Promise<Country[]> | null = null;

export const loadCountries = (token: string | null): Promise<Country[]> => {
  if (!cache) {
    cache = fetch(`${API_URL}/api/countries`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
      // neúspěch se nepamatuje – další pokus se zeptá serveru znovu
      .catch((err) => { cache = null; throw err; });
  }
  return cache;
};

export const loadCountry = async (token: string | null, isoCode: string): Promise<Country | null> => {
  const response = await fetch(`${API_URL}/api/countries/${isoCode}`, { headers: { Authorization: `Bearer ${token}` } });
  if (response.status === 404) return null;
  if (!response.ok) throw new Error(`HTTP ${response.status}`);
  return response.json();
};
