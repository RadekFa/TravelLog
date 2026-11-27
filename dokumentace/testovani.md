# Travel Log – testování na modelových scénářích

Dokument popisuje, jak byla aplikace otestována: strategii, modelové scénáře s vazbou na požadavky ze [specifikace požadavků](specifikace-pozadavku.md), výsledky a chyby nalezené při testování.

## 1. Strategie testování

Testy pokrývají tři úrovně, od izolované logiky po průchod aplikací v prohlížeči:

| Úroveň | Nástroj | Rozsah | Počet testů |
|---|---|---|---|
| Jednotkové testy backendu | JUnit 5, Mockito | logika služeb (účty, přátelství, soukromí, trasy, administrace, body a úspěchy, úložiště, podepisování odkazů) | 62 |
| Modelové scénáře nad API | Spring Boot Test, `java.net.http.HttpClient` | celá aplikace na náhodném portu nad čistou databází, volání přes REST API jako skutečný klient | 8 (+ 1 test spuštění aplikace) |
| Jednotkové testy frontendu | Vitest, Testing Library | komponenty, formuláře, výpočty, převod dat z API, úplnost překladů | 81 |
| UI modelové scénáře | Playwright, Microsoft Edge | průchody aplikací v prohlížeči včetně mobilního zobrazení | 6 |

Integrační testy používají profil `test` a vlastní databázi `travel_log_test`, kterou Flyway před každým během smaže a znovu vytvoří. Do testovací databáze se nenahrávají demo data, každý scénář si vytvoří vlastní uživatele. Testy tak na sobě nezávisí a nezasahují do vývojové databáze.

UI scénáře běží proti spuštěnému frontendu a backendu. Odpověď služby Open-Meteo je v testu podvržená, aby výsledek nezávisel na skutečném počasí ani na dostupnosti služby.

## 2. Modelové scénáře nad API

Implementace: `travel-log-backend/src/test/java/cz/upa/travellogbackend/scenario/ModelScenariosTest.java`

| ID | Scénář | Kroky a očekávaný výsledek | Požadavky |
|---|---|---|---|
| MS-01 | Nový cestovatel zapíše první cestu | Registrace → prázdný seznam cest a úroveň 1 → zápis cesty do Francie → odpověď ohlásí úspěch *První krok* → cesta je v seznamu i s poznámkou → body 450 XP (stát 100 + kontinent 250 + cesta 25 + úspěch 75), úroveň 3, titul *Turista* → cesta s dopravou *vlak* se uloží, neznámý způsob dopravy se odmítne | FR-01, FR-03, FR-08, FR-09 |
| MS-02 | Úprava a smazání cesty | Cesta s odjezdem před příjezdem se odmítne (400) → prodloužení cesty na 20 dní odemkne úspěch *Dlouhý pobyt* → po smazání cesty se oba úspěchy odeberou a body klesnou na 0 | FR-03, FR-08, FR-09 |
| MS-03 | Fotky z cesty | Nahrání fotky → fotka má podepsaný odkaz, který funguje bez přihlášení → pozměněný podpis vrátí 403 → soubor, který není obrázek, se odmítne → cizí uživatel fotku nesmaže → vlastník ji smaže | FR-04, NFR-01 |
| MS-04 | Plánovaná trasa | Trasa přes Rakousko a Švýcarsko s proběhlými daty se dokončí → vzniknou 2 cesty a úspěch *Plánovač* → opakované dokončení se odmítne → trasu s budoucí zastávkou dokončit nelze → cizí uživatel trasu nevidí | FR-12, FR-08 |
| MS-05 | Přátelé a soukromí | Hledání najde cestovatele bez e-mailu → žádost o přátelství → přijmout ji může jen adresát → oba jsou přátelé a mají úspěch *Společenský typ* → při nastavení „jen přátelé“ vidí profil přítel, cizí uživatel ne → cesta přítele je v aktivitě i žebříčku → soukromý profil zmizí i přátelům a ze žebříčku → veřejný profil vidí každý | FR-10, FR-11, NFR-01 |
| MS-06 | Administrace | Běžný uživatel do administrace nesmí (403) → administrátor zapíše cestu a pošle žádost o přátelství jako cestovatel → blokace: platný token přestane fungovat (401), přihlášení vrátí 403 a účet zmizí z hledání i profilů → sebe zablokovat nelze → odblokování → historie přihlášení obsahuje blokovaný pokus i špatné heslo → smazání uživatele → záznam akcí obsahuje blokaci, odblokování i smazání → přehled a graf aktivity | FR-14, FR-15, FR-16, NFR-01 |
| MS-07 | Zabezpečení | Bez tokenu i s neplatným tokenem 401 → cizí uživatel nemůže upravit cizí cestu → heslo je v databázi jako BCrypt hash → registrace s obsazeným e-mailem a se slabým heslem se odmítne → špatné heslo 401 | FR-01, NFR-01 |
| MS-08 | Nastavení a účet | Uložení jazyka, tmavého režimu, cíle a soukromí → domovská země se uloží, neznámý kód státu se odmítne → cíl mimo rozsah 1–195 se odmítne → změna hesla se špatným současným heslem se odmítne → po změně platí jen nové heslo → zrušení účtu → přihlášení už nejde | FR-02, FR-13, FR-18 |

## 3. UI modelové scénáře

Implementace: `travel-log/e2e/scenarios.spec.ts`

| ID | Scénář | Kroky a očekávaný výsledek | Požadavky |
|---|---|---|---|
| UI-01 | Registrace a první cesta v prohlížeči | Úvodní stránka → dvoukroková registrace → přesměrování na mapu se stavem 0 států → formulář cesty: vyhledání a výběr Francie, výběr termínu v kalendáři (shrnutí „6 dní“), doprava vlakem, poznámka → po uložení se zobrazí oznámení o úspěchu, počet států je 1 a mezi posledními cestami je karta cesty | FR-01, FR-03, FR-05, FR-08 |
| UI-02 | Detail státu | Vyhledání „japon“ v seznamu států → detail Japonska: nadpis, 8 údajů, hlavní město Tokio, počasí (21 °C, jasno, 7 dní předpovědi), mapa polohy, nejbližší státy → formulář cesty otevřený z detailu má stát předvyplněný | FR-06, FR-07 |
| UI-03 | Nastavení | Zapnutí tmavého režimu přepne motiv celé aplikace → změna jazyka na angličtinu přeloží nastavení i domovskou stránku → nastavení je uložené na serveru | FR-13 |
| UI-04 | Fotky z cesty | Detail cesty na Island → nahrání obrázku → náhled a počítadlo 1 / 30 → otevření zvětšeného zobrazení | FR-04 |
| UI-06 | Kam příště? | Odkaz ve spodní liště → filtr Evropa → hod šipkou → po ruletě a letu šipky se ukáže vybraný stát → „Naplánovat trasu“ založí trasu s tímto státem jako první zastávkou | FR-19, FR-12 |
| UI-05 | Mobilní zobrazení (390 × 844 px) | Na všech hlavních stránkách je vidět plovoucí lišta a stránka se nedá posouvat do strany; lišta ukazuje jen ikony | NFR-03 |

## 4. Výsledky

Testováno 27. 11. 2026 – Windows 11, Java 17, MySQL 8.0, Node.js 24, Microsoft Edge. Výsledky odpovídají stavu po přidání domovské země, dopravy a stránky Kam příště?.

| Sada | Výsledek |
|---|---|
| Backend – jednotkové testy, modelové scénáře a test spuštění (13 tříd) | 71 / 71 úspěšně |
| Frontend – jednotkové testy (16 souborů) | 81 / 81 úspěšně |
| UI modelové scénáře (Playwright) | 6 / 6 úspěšně |
| Statická kontrola (ESLint, TypeScript) | bez chyb |
| Produkční sestavení frontendu | úspěšně |

Všechny funkční požadavky FR-01 až FR-19 jsou pokryté alespoň jedním automatickým testem. Moderaci obsahu (FR-17) modelové scénáře neprocházejí, ověřují ji jednotkové testy služby administrace (smazání fotky včetně souboru a záznamu akce); správu uživatelů (FR-15) a záznam akcí (FR-16) navíc testy komponent administrace ve frontendu.

## 5. Chyby nalezené při testování

| Nález | Dopad | Oprava |
|---|---|---|
| Knihovna mapy (`react-simple-maps`) vyžaduje balíček `prop-types`, který nebyl uvedený v závislostech a v projektu byl jen náhodou. Po čisté instalaci se aplikace nespustila. | vysoký – nefunkční instalace | `prop-types` přidán jako přímá závislost |
| Test spuštění aplikace běžel nad vývojovou databází a aplikoval na ni migrace. | střední – testy měnily vývojová data | testovací profil s vlastní databází, která se před během vytvoří znovu |
| Odmítnuté požadavky (např. obsazený e-mail) se logovaly jako chyba serveru (ERROR). | nízký – zahlcený log | logují se jako varování |
| Při chybě serveru formulář cesty oslavoval, jako by se cesta uložila (chyba se v kontextu cest jen zalogovala). | střední – uživatel nevěděl, že cesta není uložená | uložení cesty chybu předává formuláři, který ji zobrazí |
| V editoru tras se kalendář první zastávky schovával pod další zastávky (vstupní animace vytvářela vlastní vrstvu prvku). | střední – nešlo vybrat datum | animace po doběhnutí nenechává transformaci, zastávka s otevřeným kalendářem je nad ostatními |
| Z původní administrace zůstaly nepoužívané endpointy (`GET /api/users`, `/api/users/paged`, `/api/users/stats/summary`). | nízký – zbytečně velké API | endpointy a jejich dotazy odstraněny |

## 6. Omezení testování

- Požadavek na rychlost načtení úvodní obrazovky se automaticky neměří; doporučeným doplněním je měření nástrojem Lighthouse v produkčním sestavení.
- UI scénáře vyžadují běžící aplikaci, a proto nejsou součástí `mvnw test` ani `npm test`.
- Integrační testy potřebují běžící MySQL; pro průběžnou integraci (CI) by bylo vhodné databázi spouštět v kontejneru (Testcontainers).
- Kompatibilita s prohlížeči byla ověřena v Microsoft Edge (Chromium); Firefox a Safari jen ručně.

## 7. Spuštění testů

```bash
# backend: jednotkové testy a modelové scénáře (vyžaduje MySQL)
cd travel-log-backend
./mvnw test

# frontend: jednotkové testy a kontrola kódu
cd travel-log
npm test
npm run lint

# UI scénáře: nejdřív spustit backend a frontend, pak
E2E_BASE_URL=http://localhost:5173 E2E_API_URL=http://localhost:8080 npm run test:e2e
```
