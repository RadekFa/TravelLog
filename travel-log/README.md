# TravelLog – frontend

Frontend je postaven na frameworku **React 19** s nástrojem **Vite** a jazykem **TypeScript**, styly jsou psané v **SCSS**.

## 1. Instalace závislostí
```bash
npm install
```

## 2. Spuštění vývojového serveru
Vývojový režim s podporou Hot Module Replacement (HMR). Backend musí běžet na adrese z `VITE_API_URL` (výchozí `http://localhost:8080`).
```bash
npm run dev
```

## 3. Produkční sestavení a náhled
```bash
npm run build
npm run preview
```

Adresu backendu pro jiné prostředí nastavíte proměnnou `VITE_API_URL`, například v souboru `.env.production`:
```
VITE_API_URL=https://api.example.com
```

## 4. Testy a lint
Jednotkové testy (Vitest + Testing Library) a statická kontrola kódu (ESLint):
```bash
npm test          # spuštění testů v terminálu
npm run test:ui   # grafické rozhraní Vitest
npm run lint
```

UI modelové scénáře (Playwright, složka `e2e/`) procházejí aplikaci v prohlížeči. Vyžadují běžící frontend i backend a nainstalovaný Microsoft Edge (prohlížeč se nestahuje):
```bash
E2E_BASE_URL=http://localhost:5173 E2E_API_URL=http://localhost:8080 npm run test:e2e
```
Na Windows je potřeba spouštět z cesty s velkým písmenem disku (`C:\...`), jinak Playwright načte své moduly dvakrát. Výsledky se ukládají do `e2e-report/`.

## 5. Struktura
* `src/pages` – stránky aplikace (mapa, seznam a detail zemí, detail cesty, plánované trasy a jejich editor, profil, přátelé, profil jiného cestovatele, nastavení, administrace)
* `src/components` – znovupoužitelné komponenty
* `src/context` – sdílený stav (přihlášení, nastavení, cesty, jazyk, přátelé, notifikace)
* `src/services/socialApi.ts`, `src/services/routesApi.ts`, `src/services/gamificationApi.ts`, `src/services/adminApi.ts` – volání API sociálního modulu, plánovaných tras, gamifikace a administrace
* `src/services/weatherApi.ts` – počasí v hlavním městě z Open-Meteo (bez API klíče, výsledek se 15 minut drží v paměti); `src/data/capitalLocations.ts` obsahuje souřadnice a časové pásmo hlavních měst (vygenerováno z Open-Meteo Geocoding)
* `src/styles/variables.scss` a `src/styles/design.scss` – designové tokeny (barvy pro světlý i tmavý režim, zaoblení, stíny, „liquid glass“) a společné prvky (`PageHeader`, karty, tlačítka, segmentový přepínač)
* `src/data/locales` – překlady (`cs`, `en`, `es`, `de`). Všechny texty rozhraní jsou v nich, žádný text se nepíše přímo do komponent. Referenční data z backendu se překládají podle kódů: ISO kód státu (`cz`), kód kontinentu (`EU`), kód měny (`CZK`) a kód achievementu (`first_step`). Test `locales.test.ts` hlídá, že všechny jazyky mají stejné klíče.
* `src/utils/language.ts` – podporované jazyky a výchozí jazyk nepřihlášeného návštěvníka (dřívější volba, jinak jazyk prohlížeče)
* `src/data/achievementIcons.ts` – SVG ikony achievementů podle jejich kódu
* `src/config/api.ts` – adresa backendu
* `src/utils/countryAssets.ts` – cesty k obrázkům a vlajkám odvozené z ISO kódu (soubory v `public/countries` a `public/flags`)
* `public/world.topo.json` – hranice států pro mapu (Natural Earth 1 : 50 m jako TopoJSON, ISO kód v `properties.iso`); vytváří ho `scripts/build-map.cjs`
* `public/countries/` – fotografie států (AVIF, WebP, JPG); autoři a licence vyměněných fotek jsou v `public/countries/ATTRIBUTION.md`, novou fotku připraví `scripts/make-country-image.cjs`
* `src/data/countryCentroids.ts` – středy států pro zastávky na mapě tras (těžiště největšího polygonu státu; malé státy, které mapa neobsahuje, doplněné ručně); `src/utils/geo.ts` počítá vzdušnou vzdálenost trasy
