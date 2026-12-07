// Převod mezi Date a datem ve formátu YYYY-MM-DD, jak ho posílá a přijímá backend.
// Pracuje s místním časem, aby se datum neposunulo o den kvůli časovému pásmu.

export const toIsoDate = (date: Date): string => {
  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, '0');
  const day = String(date.getDate()).padStart(2, '0');
  return `${year}-${month}-${day}`;
};

export const fromIsoDate = (value: string | null): Date | null => {
  if (!value) return null;
  const [year, month, day] = value.split('-').map(Number);
  return new Date(year, month - 1, day);
};

// časové pásmo prohlížeče pro server: denní odměny, úkoly a výzvy se obnovují o půlnoci uživatele
// (např. { 'X-Time-Zone': 'Europe/Prague' }; když ho prohlížeč nezná, server použije své pásmo)
export const timeZoneHeader = (): Record<string, string> => {
  const zone = Intl.DateTimeFormat().resolvedOptions().timeZone;
  return zone ? { 'X-Time-Zone': zone } : {};
};
