// Vygeneruje názvy hlavních měst pro kvíz na serveru z překladů frontendu.
// Server je potřebuje, aby otázka „Jaké je hlavní město…?“ neprozradila odpověď (viz QuizAssets v backendu).
// Použití (ze složky travel-log) po každé změně sekce capitals v překladech:
//   node scripts/export-quiz-capitals.cjs
// Shodu souborů s překlady hlídá test src/tests/quizCapitals.test.ts.
const fs = require("fs");
const path = require("path");

const LOCALES = path.join(__dirname, "../src/data/locales");
const TARGET = path.join(__dirname, "../../travel-log-backend/src/main/resources/quiz");
const LANGUAGES = ["cs", "en", "es", "de"];

const load = (lang) => {
  const raw = fs.readFileSync(path.join(LOCALES, `${lang}.ts`), "utf8");
  const src = raw.replace(/^\/\/.*$/gm, "").replace(/const \w+ =/, "module.exports =").replace(/export default \w+;/, "");
  const m = { exports: {} };
  new Function("module", src)(m);
  return m.exports;
};

// zápis hodnoty do .properties (soubor se čte jako UTF-8, stačí ošetřit zpětné lomítko a mezery na začátku)
const escape = (value) => value.split("\\").join("\\\\").replace(/^\s/, (s) => "\\" + s);

fs.mkdirSync(TARGET, { recursive: true });
for (const lang of LANGUAGES) {
  const capitals = load(lang).capitals;
  const lines = Object.keys(capitals).sort().map((iso) => `${iso}=${escape(capitals[iso])}`);
  const header = `# Vygenerováno z travel-log/src/data/locales/${lang}.ts (node scripts/export-quiz-capitals.cjs) – needitovat ručně`;
  fs.writeFileSync(path.join(TARGET, `capitals_${lang}.properties`), [header, ...lines, ""].join("\n"));
  console.log(lang, lines.length, "měst");
}
