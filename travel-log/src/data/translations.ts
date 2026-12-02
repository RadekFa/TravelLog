// Texty aplikace po jazycích. Čeština je v hlavním balíčku (výchozí jazyk a zdroj seznamů kódů –
// státy, měny…, které mají všechny jazyky stejné); ostatní jazyky se stahují až při použití,
// takže návštěvník nestahuje texty všech čtyř jazyků najednou.
import cs from './locales/cs';
import type { LanguageCode } from '../utils/language';

export type Translations = typeof cs;

// seznamy kódů (státy, měny) – stejné klíče ve všech jazycích, hlídá test locales.test.ts
export const baseTranslations: Translations = cs;

const loaders: Record<LanguageCode, () => Promise<{ default: Translations }>> = {
  cs: () => Promise.resolve({ default: cs }),
  en: () => import('./locales/en'),
  es: () => import('./locales/es'),
  de: () => import('./locales/de'),
};

const cache: Partial<Record<LanguageCode, Translations>> = { cs };

// už stažený jazyk (bez čekání), jinak undefined
export const cachedTranslations = (lang: LanguageCode): Translations | undefined => cache[lang];

export const loadTranslations = async (lang: LanguageCode): Promise<Translations> => {
  const cached = cache[lang];
  if (cached) return cached;
  const { default: dict } = await loaders[lang]();
  cache[lang] = dict;
  return dict;
};
