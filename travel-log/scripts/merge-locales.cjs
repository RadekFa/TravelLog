// Vloží nové klíče překladů do src/data/locales/*.ts a ověří, že všechny jazyky mají stejné klíče.
// Použití (ze složky travel-log): node scripts/merge-locales.cjs <cesta/k/doplnkum.cjs> src/data/locales
// Soubor s doplňky: module.exports = { cs: { sekce: { klic: "text" } }, en: {...}, es: {...}, de: {...} };
// Hodnota null klíč odstraní, null u celé sekce odstraní sekci.
const fs = require("fs");
const path = require("path");
const [, , ADDITIONS, LOCALES] = process.argv;
const additions = require(ADDITIONS);
const REFERENCE = ["continents", "countries", "capitals", "languages", "currencies", "achievements"];

const load = (lang) => {
  const file = path.join(LOCALES, `${lang}.ts`);
  const raw = fs.readFileSync(file, "utf8");
  const header = raw.slice(0, raw.indexOf(`const ${lang} =`));
  const src = raw.replace(/^\/\/.*$/gm, "").replace(/const \w+ =/, "module.exports =").replace(/export default \w+;/, "");
  const m = { exports: {} };
  new Function("module", src)(m);
  return { file, header, data: m.exports };
};

const keyPaths = (obj, prefix = "") =>
  Object.entries(obj).flatMap(([k, v]) =>
    v && typeof v === "object" ? keyPaths(v, `${prefix}${k}.`) : [`${prefix}${k}`]
  );

const result = {};
for (const lang of Object.keys(additions)) {
  const { file, header, data } = load(lang);
  for (const [section, entries] of Object.entries(additions[lang])) {
    if (entries === null) { delete data[section]; continue; } // null u sekce ji celou odstraní
    data[section] = { ...(data[section] || {}), ...entries };
    // hodnota null klíč odstraní
    for (const [k, v] of Object.entries(entries)) if (v === null) delete data[section][k];
  }
  // UI sekce před referenčními daty, referenční data v původním pořadí na konci
  const ordered = {};
  for (const k of Object.keys(data)) if (!REFERENCE.includes(k)) ordered[k] = data[k];
  for (const k of REFERENCE) if (data[k]) ordered[k] = data[k];

  const body = JSON.stringify(ordered, null, 2).replace(/^(\s*)"([A-Za-z_$][\w$]*)":/gm, "$1$2:");
  fs.writeFileSync(file, `${header}const ${lang} = ${body};\n\nexport default ${lang};\n`);
  result[lang] = new Set(keyPaths(ordered));
}

const base = result.en;
for (const [lang, keys] of Object.entries(result)) {
  const missing = [...base].filter((k) => !keys.has(k));
  const extra = [...keys].filter((k) => !base.has(k));
  console.log(lang, keys.size, "klíčů", missing.length ? "CHYBÍ: " + missing.join(", ") : "", extra.length ? "NAVÍC: " + extra.join(", ") : "");
}
