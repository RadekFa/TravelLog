import React, { createContext, useCallback, useContext, useEffect, useMemo, useState, type ReactNode } from 'react';
import { useSettings } from './SettingsContext';
import { cachedTranslations, loadTranslations, type Translations } from '../data/translations';
import { isSupportedLanguage, type LanguageCode } from '../utils/language';

export type { LanguageCode };

// hodnoty dosazované do textu místo zástupných symbolů, např. {role}
type TranslationParams = Record<string, string | number>;

interface LanguageContextType {
  lang: LanguageCode;
  t: (key: string, params?: TranslationParams) => string;
  // text podle počtu: vybere klíč key_one / key_few / key_many / key_other podle pravidel jazyka
  // (čeština: 1 den, 2 dny, 5 dní) a dosadí {count}
  plural: (key: string, count: number, params?: TranslationParams) => string;
}

const LanguageContext = createContext<LanguageContextType | undefined>(undefined);

export const LanguageProvider: React.FC<{ children: ReactNode }> = ({ children }) => {
  const { settings } = useSettings();

  // Zdroj pravdy pro požadovaný jazyk
  const currentLang: LanguageCode = isSupportedLanguage(settings.language) ? settings.language : 'en';

  // texty jazyka, který ještě není stažený, se načtou na pozadí; do té doby zůstane předchozí jazyk
  const [loaded, setLoaded] = useState<{ lang: LanguageCode; dict: Translations } | null>(() => {
    const dict = cachedTranslations(currentLang);
    return dict ? { lang: currentLang, dict } : null;
  });
  const cached = cachedTranslations(currentLang);
  const shown = cached ? { lang: currentLang, dict: cached } : loaded;

  useEffect(() => {
    if (cachedTranslations(currentLang)) return;
    let ignore = false;
    loadTranslations(currentLang)
      .then((dict) => { if (!ignore) setLoaded({ lang: currentLang, dict }); })
      // bez sítě se jazyk nestáhne – aplikace zůstane česky
      .catch(() => { if (!ignore) setLoaded({ lang: 'cs', dict: cachedTranslations('cs')! }); });
    return () => { ignore = true; };
  }, [currentLang]);

  const shownLang = shown?.lang ?? 'cs';
  const dict = shown?.dict;

  // jazyk stránky pro čtečky obrazovky a dělení slov v prohlížeči
  useEffect(() => {
    document.documentElement.lang = shownLang;
  }, [shownLang]);

  // funkce se mění jen se změnou jazyka, aby nespouštěla efekty komponent zbytečně znovu
  const t = useCallback((key: string, params?: TranslationParams): string => {
    const keys = key.split('.');
    let result: unknown = dict;

    for (const k of keys) {
      if (result && typeof result === 'object' && k in result) {
        result = (result as Record<string, unknown>)[k];
      } else {
        // Fallback: Pokud klíč neexistuje, vrátíme název klíče (poslední část)
        return keys[keys.length - 1];
      }
    }
    if (typeof result !== 'string') return keys[keys.length - 1];

    return params
      ? result.replace(/\{(\w+)\}/g, (match, name) => (name in params ? String(params[name]) : match))
      : result;
  }, [dict]);

  const plural = useCallback((key: string, count: number, params?: TranslationParams): string => {
    const category = new Intl.PluralRules(shownLang).select(count);
    return t(`${key}_${category}`, { count, ...params });
  }, [shownLang, t]);

  const value = useMemo(() => ({ lang: shownLang, t, plural }), [shownLang, t, plural]);

  // první stažení jiného jazyka než češtiny trvá zlomek vteřiny – raději nic než text ve špatném jazyce
  if (!dict) return null;

  return (
    <LanguageContext.Provider value={value}>
      {children}
    </LanguageContext.Provider>
  );
};

export const useLanguage = () => {
  const context = useContext(LanguageContext);
  if (context === undefined) {
    throw new Error('useLanguage must be used within a LanguageProvider');
  }
  return context;
};
