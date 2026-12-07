import { describe, expect, test } from "vitest";
import cs from "../data/locales/cs";
import en from "../data/locales/en";
import es from "../data/locales/es";
import de from "../data/locales/de";
import csServer from "../../../travel-log-backend/src/main/resources/quiz/capitals_cs.properties?raw";
import enServer from "../../../travel-log-backend/src/main/resources/quiz/capitals_en.properties?raw";
import esServer from "../../../travel-log-backend/src/main/resources/quiz/capitals_es.properties?raw";
import deServer from "../../../travel-log-backend/src/main/resources/quiz/capitals_de.properties?raw";

// server zná názvy hlavních měst kvůli kvízu (otázka nesmí prozradit odpověď kódem státu);
// jeho soubory se generují z překladů příkazem node scripts/export-quiz-capitals.cjs
const LOCALES = {
  cs: { app: cs.capitals, server: csServer },
  en: { app: en.capitals, server: enServer },
  es: { app: es.capitals, server: esServer },
  de: { app: de.capitals, server: deServer },
};

const parse = (properties: string): Record<string, string> =>
  Object.fromEntries(properties.split(/\r?\n/)
    .filter((line) => line && !line.startsWith("#"))
    .map((line) => {
      const at = line.indexOf("=");
      return [line.slice(0, at), line.slice(at + 1).replace(/\\(.)/g, "$1")];
    }));

describe("Kvíz – hlavní města na serveru", () => {
  test.each(Object.keys(LOCALES))("%s: shodují se s překlady (jinak spusť scripts/export-quiz-capitals.cjs)", (lang) => {
    const { app, server } = LOCALES[lang as keyof typeof LOCALES];
    expect(parse(server)).toEqual(app);
  });
});
