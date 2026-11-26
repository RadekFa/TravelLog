// Podporované jazyky aplikace a volba výchozího jazyka pro nepřihlášeného návštěvníka
export const SUPPORTED_LANGUAGES = ['cs', 'en', 'es', 'de'] as const;
export type LanguageCode = typeof SUPPORTED_LANGUAGES[number];

// názvy jazyků v daném jazyce, aby je návštěvník poznal bez ohledu na aktuální překlad
export const LANGUAGE_NAMES: Record<LanguageCode, string> = {
  cs: 'Čeština',
  en: 'English',
  es: 'Español',
  de: 'Deutsch',
};

const STORAGE_KEY = 'language';

export const isSupportedLanguage = (value: string | null | undefined): value is LanguageCode =>
  SUPPORTED_LANGUAGES.includes(value as LanguageCode);

// pořadí: dřívější volba uložená v prohlížeči, jazyk prohlížeče, angličtina
export const detectInitialLanguage = (): LanguageCode => {
  try {
    const stored = localStorage.getItem(STORAGE_KEY);
    if (isSupportedLanguage(stored)) return stored;
  } catch {
    // localStorage nemusí být dostupné (např. anonymní režim) – pokračujeme jazykem prohlížeče
  }
  for (const browserLanguage of navigator.languages ?? [navigator.language]) {
    const code = browserLanguage.slice(0, 2).toLowerCase();
    if (code === 'sk') return 'cs'; // slovensky mluvícím je čeština bližší než angličtina
    if (isSupportedLanguage(code)) return code;
  }
  return 'en';
};

export const storeLanguage = (language: string) => {
  try {
    localStorage.setItem(STORAGE_KEY, language);
  } catch {
    // volba jazyka se pak jen nezapamatuje pro příští návštěvu
  }
};
