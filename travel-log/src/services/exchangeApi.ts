// Kurzy měn pro přepočet výdajů na jednu měnu (ExchangeRate-API, otevřený endpoint bez klíče, aktualizace jednou denně).
// Kurzy se neukládají do databáze, jen do paměti a sessionStorage prohlížeče.

const RATES_URL = 'https://open.er-api.com/v6/latest';
const CACHE_MS = 6 * 60 * 60 * 1000;

export type Rates = Record<string, number>;

const memory = new Map<string, Promise<Rates>>();

const readCache = (base: string): Rates | null => {
  try {
    const raw = sessionStorage.getItem(`rates:${base}`);
    if (!raw) return null;
    const { at, rates } = JSON.parse(raw);
    return Date.now() - at < CACHE_MS ? rates : null;
  } catch {
    return null;
  }
};

// kurzy vůči základní měně: rates[X] = kolik X je jedna jednotka základní měny
export const loadRates = (base: string): Promise<Rates> => {
  const cached = readCache(base);
  if (cached) return Promise.resolve(cached);
  if (!memory.has(base)) {
    const request = fetch(`${RATES_URL}/${base}`)
      .then((response) => response.json())
      .then((data) => {
        if (data.result !== 'success') throw new Error('Rates unavailable');
        try { sessionStorage.setItem(`rates:${base}`, JSON.stringify({ at: Date.now(), rates: data.rates })); } catch { /* bez úložiště jen bez cache */ }
        return data.rates as Rates;
      })
      .catch((err) => { memory.delete(base); throw err; });
    memory.set(base, request);
  }
  return memory.get(base)!;
};

// přepočet částky do základní měny kurzů; null, pokud kurz chybí
export const convert = (amount: number, from: string, base: string, rates: Rates | null): number | null => {
  if (from === base) return amount;
  const rate = rates?.[from];
  return rate ? amount / rate : null;
};
