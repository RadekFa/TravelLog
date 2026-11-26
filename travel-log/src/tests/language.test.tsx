import { render, screen } from "@testing-library/react";
import { describe, test, expect, vi, beforeEach, afterEach } from "vitest";
import { detectInitialLanguage, storeLanguage } from "../utils/language";
import { LanguageProvider, useLanguage } from "../context/LanguageContext";

const settingsMock = vi.hoisted(() => ({ language: 'en' }));
vi.mock('../context/SettingsContext', () => ({
  useSettings: () => ({ settings: settingsMock })
}));

// nastaví jazyky prohlížeče, které jsdom jinak hlásí jako ["en-US"]
const mockBrowserLanguages = (languages: string[]) =>
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(languages);

describe("Výchozí jazyk návštěvníka", () => {
  beforeEach(() => localStorage.clear());
  afterEach(() => vi.restoreAllMocks());

  test("použije jazyk dříve zvolený v prohlížeči", () => {
    mockBrowserLanguages(['de-DE']);
    storeLanguage('es');
    expect(detectInitialLanguage()).toBe('es');
  });

  test("bez uložené volby použije jazyk prohlížeče", () => {
    mockBrowserLanguages(['cs-CZ', 'en']);
    expect(detectInitialLanguage()).toBe('cs');
  });

  test("slovenskému prohlížeči nabídne češtinu", () => {
    mockBrowserLanguages(['sk-SK']);
    expect(detectInitialLanguage()).toBe('cs');
  });

  test("nepodporovaný jazyk prohlížeče vrátí angličtinu", () => {
    mockBrowserLanguages(['ja-JP']);
    expect(detectInitialLanguage()).toBe('en');
  });

  test("ignoruje neplatnou uloženou hodnotu", () => {
    mockBrowserLanguages(['de-DE']);
    localStorage.setItem('language', 'xx');
    expect(detectInitialLanguage()).toBe('de');
  });
});

// pomocná komponenta, která vypíše výsledek překladu
const Translate = ({ k, params }: { k: string; params?: Record<string, string | number> }) => {
  const { t } = useLanguage();
  return <span data-testid="out">{t(k, params)}</span>;
};

describe("Překladová funkce t()", () => {
  test("vrátí text v jazyce z nastavení", () => {
    settingsMock.language = 'cs';
    render(<LanguageProvider><Translate k="countries.cz" /></LanguageProvider>);
    expect(screen.getByTestId('out')).toHaveTextContent('Česko');
  });

  test("dosadí hodnoty do zástupných symbolů", () => {
    settingsMock.language = 'en';
    render(<LanguageProvider><Translate k="admin.showing_count" params={{ count: 27 }} /></LanguageProvider>);
    expect(screen.getByTestId('out')).toHaveTextContent('Showing 27 registered members');
  });

  test("u neexistujícího klíče vrátí jeho poslední část", () => {
    settingsMock.language = 'en';
    render(<LanguageProvider><Translate k="settings.does_not_exist" /></LanguageProvider>);
    expect(screen.getByTestId('out')).toHaveTextContent('does_not_exist');
  });

  test("plural() použije správný český tvar podle počtu", () => {
    settingsMock.language = 'cs';
    const Plural = ({ count }: { count: number }) => {
      const { plural } = useLanguage();
      return <span data-testid={`p${count}`}>{plural('trip_detail.days', count)}</span>;
    };
    render(<LanguageProvider><Plural count={1} /><Plural count={3} /><Plural count={5} /></LanguageProvider>);
    expect(screen.getByTestId('p1')).toHaveTextContent('1 den');
    expect(screen.getByTestId('p3')).toHaveTextContent('3 dny');
    expect(screen.getByTestId('p5')).toHaveTextContent('5 dní');
  });

  test("plural() v angličtině rozliší jednotné a množné číslo", () => {
    settingsMock.language = 'en';
    const Plural = ({ count }: { count: number }) => {
      const { plural } = useLanguage();
      return <span data-testid={`p${count}`}>{plural('trip_detail.photos', count)}</span>;
    };
    render(<LanguageProvider><Plural count={1} /><Plural count={4} /></LanguageProvider>);
    expect(screen.getByTestId('p1')).toHaveTextContent('1 photo');
    expect(screen.getByTestId('p4')).toHaveTextContent('4 photos');
  });

  test("nastaví jazyk dokumentu pro čtečky obrazovky", () => {
    settingsMock.language = 'de';
    render(<LanguageProvider><Translate k="settings.title" /></LanguageProvider>);
    expect(document.documentElement.lang).toBe('de');
  });
});
