import { describe, test, expect } from "vitest";
import cs from "../data/locales/cs";
import en from "../data/locales/en";
import es from "../data/locales/es";
import de from "../data/locales/de";

const translationsData = { cs, en, es, de };
import { SUPPORTED_LANGUAGES } from "../utils/language";

// vrátí seznam cest ke všem textům, např. "settings.title" nebo "countries.cz"
const keyPaths = (obj: object, prefix = ""): string[] =>
  Object.entries(obj).flatMap(([key, value]) =>
    value && typeof value === "object" ? keyPaths(value, `${prefix}${key}.`) : [`${prefix}${key}`]
  );

const valueAt = (obj: object, path: string): unknown =>
  path.split(".").reduce<unknown>((acc, key) => (acc as Record<string, unknown>)?.[key], obj);

describe("Jazykové soubory", () => {
  const reference = keyPaths(translationsData.en).sort();

  test("každý podporovaný jazyk má svůj soubor s texty", () => {
    expect(Object.keys(translationsData).sort()).toEqual([...SUPPORTED_LANGUAGES].sort());
  });

  test.each(SUPPORTED_LANGUAGES)("jazyk %s má stejné klíče jako angličtina", (lang) => {
    expect(keyPaths(translationsData[lang]).sort()).toEqual(reference);
  });

  test.each(SUPPORTED_LANGUAGES)("jazyk %s nemá prázdné texty", (lang) => {
    const empty = reference.filter((path) => {
      const value = valueAt(translationsData[lang], path);
      return typeof value !== "string" || value.trim() === "";
    });
    expect(empty).toEqual([]);
  });

  test("zástupné symboly jako {count} jsou ve všech jazycích stejné", () => {
    const placeholders = (text: unknown) => String(text).match(/\{\w+\}/g)?.sort() ?? [];
    for (const path of reference) {
      const expected = placeholders(valueAt(translationsData.en, path));
      for (const lang of SUPPORTED_LANGUAGES) {
        expect(placeholders(valueAt(translationsData[lang], path)), `${lang}.${path}`).toEqual(expected);
      }
    }
  });
});
