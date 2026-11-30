// relativní čas příspěvku („před 3 hodinami“); starší než čtyři týdny se ukáže jako datum
const STEPS: [Intl.RelativeTimeFormatUnit, number][] = [
  ['minute', 60],
  ['hour', 60 * 60],
  ['day', 24 * 60 * 60],
  ['week', 7 * 24 * 60 * 60],
];

export const timeAgo = (iso: string, lang: string, now: Date = new Date()): string => {
  const date = new Date(iso);
  const seconds = Math.round((now.getTime() - date.getTime()) / 1000);
  const format = new Intl.RelativeTimeFormat(lang, { numeric: 'auto' });
  if (seconds < 60) return format.format(0, 'second');
  if (seconds >= 4 * 7 * 24 * 60 * 60) {
    return date.toLocaleDateString(lang, { day: 'numeric', month: 'long', year: 'numeric' });
  }
  let unit: Intl.RelativeTimeFormatUnit = 'minute';
  let size = 60;
  for (const [stepUnit, stepSize] of STEPS) {
    if (seconds >= stepSize) {
      unit = stepUnit;
      size = stepSize;
    }
  }
  return format.format(-Math.floor(seconds / size), unit);
};

// rozsah dat cesty v jazyce uživatele („10.–24. 10. 2026“)
export const dateRange = (from: string, to: string, lang: string): string => {
  const options: Intl.DateTimeFormatOptions = { day: 'numeric', month: 'numeric', year: 'numeric' };
  const start = new Date(`${from}T12:00:00`);
  const end = new Date(`${to}T12:00:00`);
  if (from === to) return start.toLocaleDateString(lang, options);
  return new Intl.DateTimeFormat(lang, options).formatRange(start, end);
};
