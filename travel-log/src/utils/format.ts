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
