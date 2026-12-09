# Travel Log – pokyny pro Clauda

Bakalářská práce „Webová aplikace cestovatelský deník“. Jediný vývojář, repozitář `RadekFa/TravelLog` na GitHubu.

**Než začneš, přečti si [dokumentace/prubeh-vyvoje.md](dokumentace/prubeh-vyvoje.md).** Je v něm aktuální stav, co zbývá a deník dosavadní práce. Po každém dokončeném kroku do něj připiš záznam (viz konec souboru).

## Jak komunikovat a pracovat

- S uživatelem mluv **výhradně česky**, včetně krátkých průběžných zpráv. Anglicky jen kód, příkazy a identifikátory.
- Commituj přímo do `main` po každém ověřeném a uceleném kroku. Zprávy commitů piš česky ve stylu historie (např. „Kontrola aplikace B: rozložení, jednotné stavy…“).
- **Push jen na výslovnou žádost.** Před pushem projdi odchozí diff, jestli v něm nejsou tajné údaje nebo zálohy DB.
- Nikdy necommituj `.vscode/`, zálohy databáze ani tajné údaje. Ptej se před destruktivními git operacemi (force-push, přepis historie).
- Necommituj soubory, které uživatel zrovna upravuje sám (typicky `README.md` a `dokumentace/*.md`). Přidávej do commitu jen konkrétní cesty, ne `git add -A`.
- Termín: ideálně polovina prosince 2026, ale je pružný – raději dělat věci pořádně než osekávat.
- Text práce a dokumentaci uživatel chce psát **až na konci**, po dokončení funkcí. Do té doby jen průběžně zapisuj, co má dokumentace pokrýt (seznam v deníku vývoje).

## Struktura

| Složka | Obsah |
|---|---|
| `travel-log/` | frontend: React 19 + TypeScript + Vite + SCSS, testy Vitest + Testing Library |
| `travel-log-backend/` | backend: Spring Boot 4, Java 17, Spring Security (JWT), JPA, Flyway, MySQL 8, WebSocket (STOMP) |
| `dokumentace/` | SRS, SDD, příručky, testování, zhodnocení – text bakalářky (doplní se na konci) |

## Spuštění a kontroly

```bash
# backend (port 8080; DB a tajemství přes proměnné prostředí, výchozí hodnoty v application.properties)
cd travel-log-backend
./mvnw spring-boot:run
./mvnw -o test                       # testy backendu (116 testů, včetně modelových scénářů MS-01 až MS-26 a testu demo režimu)
./mvnw -o -q -DskipTests package     # jar pro spuštění: java -jar target/travel-log-backend-0.0.1-SNAPSHOT.jar

# frontend (port 5173)
cd travel-log
npm run dev
npx tsc -b && npx eslint src && npx vitest run && npm run build   # všechny kontroly před commitem
E2E_BASE_URL=http://localhost:5174 E2E_API_URL=http://localhost:8081 npx playwright test   # 6 UI scénářů proti běžícímu zkušebnímu prostředí (v PowerShellu přes $env:)
```

- **Nepoužívej `./mvnw clean`, když je otevřený VS Code.** Rozbije stav rozšíření Java (sdílí `target/`). Pokud clean nutně potřebuješ, hned potom spusť `./mvnw -o test`.
- Java 17 je v `pom.xml` záměrně, nepřepínej ji.
- Změnu backendu je potřeba přeložit a backend restartovat. Frontend se obnoví sám (Vite).
- Druhé, zkušební prostředí pro snímky obrazovky: backend na 8081 s databází `travel_log_feed_check` (`DB_URL=... CORS_ALLOWED_ORIGINS=http://localhost:5174 java -jar ... --server.port=8081`), frontend `VITE_API_URL=http://localhost:8081 npx vite --port 5174`. Demo účty (např. `emma2@travel.com`, `hans3@travel.com`, `admin`, `test@test.com`) mají společné heslo – zeptej se na něj uživatele (do repozitáře ho záměrně nepíšeme).
- **Nasazení / veřejná ukázka:** `Dockerfile` v kořeni (sestavuje se z kořene kvůli vlajkám kvízu), `travel-log/vercel.json`, profil `prod`, demo režim (`DEMO_ENABLED`, `service/DemoService`) a první správce z `ADMIN_EMAIL`/`ADMIN_PASSWORD` (`service/AdminBootstrap`). Návod: [dokumentace/nasazeni.md](dokumentace/nasazeni.md). Uživatel zatím **nechce nic veřejně nasazovat** – účty na hostingu nezakládej, dokud o to nepožádá.
- Snímky obrazovky a kontrola přístupnosti: Playwright z `travel-log/node_modules` s prohlížečem Edge (`C:/Program Files (x86)/Microsoft/Edge/Application/msedge.exe`), šířky 1366 px (počítač) a 390 px (telefon), světlý i tmavý režim.

## Zásady návrhu (dohodnuté s uživatelem)

- **Databáze obsahuje jen nutná data.** Žádné odvoditelné údaje ani texty k překladu. Názvy států, hlavních měst, úspěchů apod. jsou ve frontendu v `src/data/locales/{cs,en,es,de}.ts` pod kódy (ISO kód státu, kód kontinentu, kód úspěchu). Cesty k obrázkům se odvozují z ISO kódu.
- **Schéma jen přes Flyway.** Nová změna = nová migrace `V{n}__popis.sql`, nikdy neupravuj už použitou. `ddl-auto=validate`. Poslední migrace: viz deník vývoje.
- **Jedna cesta = jeden stát.** Plánované trasy pracují jen se státy (žádná města ani geokódování), pokud to uživatel sám znovu neotevře.
- **Žádná placená API.**
- **Kvíz neprozrazuje odpověď:** otázka pro hráče nesmí obsahovat kód správného státu. Vlajky vydává server, názvy hlavních měst má server v `quiz/capitals_*.properties`. Po změně sekce `capitals` v překladech spusť `node scripts/export-quiz-capitals.cjs` (hlídá to test `quizCapitals.test.ts`).
- **Den podle uživatele:** odměny a výzvy počítají „dnes“ v časovém pásmu z hlavičky `X-Time-Zone` (`service/UserTime`, `utils/date.ts` → `timeZoneHeader`). Nové denní funkce dělej stejně.
- **Překlady:** každý nový text do všech čtyř jazyků. Pomůcka: `node scripts/merge-locales.cjs <doplnky.cjs> src/data/locales` (ze složky `travel-log`), která vloží klíče a ověří, že všechny jazyky mají stejné klíče.
- **Sledování jako Instagram** (tabulka `follows`, V31): řádek pro každý směr se stavem `APPROVED`/`REQUESTED`. Viditelnost profilu `PUBLIC` (sledování hned), `FOLLOWERS` (soukromý účet, sledování = žádost), `PRIVATE` (jen já). Přátelé = vzájemné schválené sledování (žebříček, spolucestující, zprávy). Obsah jen pro sledující nikdy neukazuj neschváleným, ani zmíněným (@jméno), kteří cestu vidět nesmí – ti dostanou upozornění bez textu a uvidí zamčenou cestu.
- **Zprávy:** přátelé si píšou volně, ostatní posílají žádost o zprávu (příjemce ji přijme/odmítne). Blokovaní psát nemohou. 1:1 i skupiny, text, obrázky, sdílení cesty, odpovědi s citací, reakce, mazání. Doručování přes WebSocket. Administrátor soukromé zprávy nečte. Účastník může cizí zprávu nahlásit (i v nepřijaté žádosti o zprávu) a administrátor pak vidí jen tuto zprávu, ne zbytek konverzace (V36, `ReportService`). Do záznamu akcí nejde obsah zprávy, jen autor.
- **Rozložení:** na počítači postranní panel a širší obsah, na telefonu plovoucí spodní menu s pěti sekcemi (Domů, Objevovat, Komunita, Hra, Profil) a záložkami uvnitř sekcí.

## Konvence v kódu

- Komentáře v kódu česky, krátce a k věci (proč, ne co).
- Stavy obsahu: `components/StateMessage.tsx` – `LoadingState`, `ErrorState` (s `onRetry`), `EmptyState` (`compact` uvnitř karet). Krátké nápovědy v kartách třídou `.empty-hint`.
- Potvrzení nevratných akcí: `components/ConfirmPopover.tsx`.
- Modální okna: `components/Modal.tsx` (vrstva, Escape, klik vedle, fokus, zámek posouvání). Malé okno třídou `dialog` (+ `dialog-form`, `dialog-close`, `dialog-actions`… v `Modal.scss`), velký formulář `sheet` s `sheet` prop.
- Tlačítka jen přes `.btn` (`btn-primary`, `btn-secondary`, `btn-outline`, `btn-ghost`, `btn-danger`, `btn-danger-solid`, `btn-sm`), žádné vlastní třídy tlačítek po stránkách.
- Obecné texty (ano, ne, zrušit, smazat, uložit, zpět, zavřít, odebrat) jsou v `common.*`, nepřidávej jejich kopie do sekcí.
- Chyby akcí: `useAlertToast().showAlert(text, 'error')`. Chyba API nese stav: `ApiError` v `services/socialApi.ts`.
- Katalog států: `services/countriesApi.ts` (`loadCountries`, `TOTAL_COUNTRIES = 196`) a hook `utils/useCountries.ts`.
- Formát dat: `utils/format.ts` – `formatDateRange`, `tripDays`. Stav cesty: `utils/tripStatus.ts`.
- Opakování načtení: stav `attempt` v závislostech efektu a `retry = () => { setFailed(false); setAttempt(n => n + 1); }`.
- Mřížky s jedním sloupcem: `grid-template-columns: minmax(0, 1fr)`, ne `1fr` (široký obsah by jinak vytlačil sloupec mimo obrazovku).
- Testy frontendu: komponenty s `useAlertToast` potřebují mock `vi.mock('../context/AlertToastContext', () => ({ useAlertToast: () => ({ showAlert: vi.fn() }) }))`. Mock `socialApi` musí přes `importOriginal` zachovat `ApiError`.
- Soubory mají konce řádků CRLF – skripty, které hledají víceřádkový text, s tím musí počítat.
