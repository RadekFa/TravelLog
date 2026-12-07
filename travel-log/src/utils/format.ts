// Formátování hodnot pro zobrazení.

// čitelná velikost úložiště (B, kB, MB, GB)
export const formatBytes = (bytes: number, lang: string): string => {
  const units = ['B', 'kB', 'MB', 'GB'];
  let value = bytes;
  let unit = 0;
  while (value >= 1024 && unit < units.length - 1) {
    value /= 1024;
    unit++;
  }
  return `${value.toLocaleString(lang, { maximumFractionDigits: unit === 0 ? 0 : 1 })} ${units[unit]}`;
};

// rozsah dat cesty podle jazyka, např. "3.–9. 5. 2025" nebo "May 3 – 9, 2025"
// month 'long' vypíše měsíc slovem celý (hlavička detailu cesty)
export const formatDateRange = (from: string, to: string, lang: string, month: 'short' | 'long' = 'short'): string => {
  const start = new Date(from);
  const end = new Date(to);
  if (Number.isNaN(start.getTime()) || Number.isNaN(end.getTime())) return '';
  const format = new Intl.DateTimeFormat(lang, { day: 'numeric', month, year: 'numeric' });
  return start.getTime() === end.getTime() ? format.format(start) : format.formatRange(start, end);
};

// počet dní cesty včetně dne příjezdu i odjezdu
export const tripDays = (from: string, to: string): number => {
  const days = Math.round((new Date(to).getTime() - new Date(from).getTime()) / 86_400_000) + 1;
  return Number.isFinite(days) && days > 0 ? days : 1;
};

// zkrácený zápis velkého čísla podle jazyka, např. "10,9 mil." nebo "10.9M"
export const formatCompact = (value: number, lang: string): string =>
  new Intl.NumberFormat(lang, { notation: 'compact', maximumFractionDigits: 1 }).format(value);
