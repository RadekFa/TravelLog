// Číselník států ze serveru načtený jednou za běh aplikace (měna domovské země pro rozpočet).
import { API_URL } from '../config/api';

export interface CountryInfo {
  isoCode: string;
  continent: string;
  currencyCode: string;
}

let cache: Promise<CountryInfo[]> | null = null;

export const loadCountries = (token: string | null): Promise<CountryInfo[]> => {
  if (!cache) {
    cache = fetch(`${API_URL}/api/countries`, { headers: { Authorization: `Bearer ${token}` } })
      .then((response) => (response.ok ? response.json() : Promise.reject(new Error(`HTTP ${response.status}`))))
      .catch((err) => { cache = null; throw err; });
  }
  return cache;
};
