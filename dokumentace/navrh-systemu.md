# Travel Log – návrh systému (aktualizace)

Tento dokument aktualizuje původní *System Design Document* (`Travel Log - SDD.pdf`) podle výsledné implementace: architekturu, datový model, API, zabezpečení, gamifikaci a designový systém.

## 1. Architektura

Aplikace je rozdělená na samostatný frontend (SPA) a backend (REST API) nad relační databází.

| Vrstva | Technologie | Odpovědnost |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, SCSS, react-router, react-simple-maps, framer-motion, recharts | uživatelské rozhraní, překlady, výpočty pro zobrazení (statistiky, rozsahy dat), komunikace s API |
| Backend | Spring Boot 4 (Java 17), Spring Security, Spring Data JPA, Flyway | business logika, autorizace, validace, výpočet úspěchů a bodů, ukládání souborů |
| Databáze | MySQL 8 | uživatelská data a nezbytná referenční data |
| Souborové úložiště | lokální disk (adresář `STORAGE_ROOT`) | fotky z cest a profilové fotky |
| Externí služba | Open-Meteo (z prohlížeče) | aktuální počasí a předpověď v hlavních městech |

Backend je členěný do vrstev controller → service → repository → entity. Chyby převádí na jednotné odpovědi `GlobalExceptionHandler` (400 neplatný požadavek, 401 nepřihlášený, 403 bez oprávnění, 404 nenalezeno, 413 příliš velký soubor).

### Rozhodnutí o návrhu

| Rozhodnutí | Důvod |
|---|---|
| Texty, překlady a obrázky států jsou ve frontendu, databáze obsahuje jen kódy (ISO kód státu, kód kontinentu, měny a úspěchu). | Databáze drží jen nezbytná data; přidání jazyka nevyžaduje změnu databáze. |
| Souřadnice a časová pásma hlavních měst jsou statický soubor ve frontendu (vygenerovaný z Open-Meteo Geocoding). | Geografická data se nemění a nepatří do uživatelské databáze. |
| Fotky se ukládají na disk, v databázi je jen relativní cesta; klient dostává podepsané odkazy s omezenou platností. | Databáze nebobtná o binární data; odkaz nelze zneužít po vypršení ani pozměnit. |
| Body a úrovně se neukládají, počítají se z aktuálních dat. | Nemohou se rozejít se skutečností (např. po smazání cesty). |
| Úspěchy se ukládají jen s okamžikem získání a po každé změně dat se synchronizují. | Datum získání je historický údaj, splnění podmínky se vždy přepočítá. |
| Administrátor je cestovatel s rozšířeným oprávněním. | Jeden typ účtu, administrátor může aplikaci normálně používat. |
| Blokace účtu je sloupec `blocked_at`, kontroluje se při přihlášení i v JWT filtru. | Blokace platí okamžitě, i pro již vydaný token. |
| Mapa je TopoJSON z Natural Earth 1 : 50 m (`public/world.topo.json`, vytváří `scripts/build-map.cjs`), zjednodušený na ~200 kB. | Sdílené hranice se po zjednodušení ani při přiblížení nerozejdou; mapa obsahuje i mikrostáty. |
| Animace přiblížení na stránce Kam příště? mění jen SVG transformaci skupiny s mapou. | Změna polohy mapy v knihovně v každém snímku animace by zahltila React vnořenými aktualizacemi. |
| Volba oslavy po uložení cesty se pamatuje v prohlížeči (localStorage). | Je to čistě vzhledová předvolba, do databáze nepatří. |
| Počasí se načítá přímo z prohlížeče. | Služba nevyžaduje klíč; jednodušší architektura. Nevýhodou je, že IP adresa uživatele je vidět službě Open-Meteo (viz další rozvoj). |

## 2. Datový model

Schéma vytváří migrace Flyway `V1`–`V10`; Hibernate ho při startu jen kontroluje (`ddl-auto=validate`).

| Tabulka | Obsah | Klíčové vazby a omezení |
|---|---|---|
| `users` | e-mail, heslo (BCrypt), přezdívka, jméno, datum narození, role, okamžik registrace a blokace | unikátní e-mail a přezdívka |
| `user_settings` | cestovatelský cíl, oznámení, tmavý režim, jazyk, viditelnost profilu, cesta k profilové fotce, domovská země | 1 : 1 k `users`; domovská země je cizí klíč na `countries` |
| `countries` | ISO kód, kontinent, počet obyvatel, rozloha, kód měny (196 států) | referenční data |
| `user_visited_countries` | cesta: uživatel, stát, příjezd, odjezd, poznámka, způsob dopravy, okamžik zápisu | `CHECK` odjezd ≥ příjezd a povolené hodnoty dopravy; stát `ON DELETE RESTRICT` |
| `trip_photos` | relativní cesta k souboru, typ, velikost, popisek | N : 1 k cestě, mazání kaskádou |
| `achievements` | kód, typ vyhodnocení, požadovaná hodnota, cílové kontinenty (31 úspěchů) | referenční data |
| `user_achievements` | získaný úspěch a okamžik získání | unikátní dvojice uživatel – úspěch |
| `friendships` | žadatel, adresát, stav (čeká / přijato), okamžiky | jedna dvojice bez ohledu na směr (virtuální sloupce `user_low`, `user_high` s unikátním indexem) |
| `planned_routes` | název, plánovaný začátek a konec, poznámka, okamžik dokončení | N : 1 k `users` |
| `route_stops` | pořadí, stát, příjezd a odjezd | N : 1 k trase |
| `admin_actions` | administrátor, akce, cíl, popis, okamžik | jméno administrátora se ukládá i jako text, záznam přežije smazání účtu |
| `login_events` | uživatel, výsledek (úspěch, špatné heslo, blokace), IP adresa, prohlížeč, okamžik | mazání po 180 dnech |

Demo data pro vývoj (`db/demo/R__demo_data.sql`) se do produkce ani do testů nenahrávají.

## 3. REST API

Všechny endpointy kromě registrace, přihlášení a podepsaných odkazů na soubory vyžadují JWT token v hlavičce `Authorization`. Interaktivní dokumentace (Swagger) je ve vývojovém prostředí na `/swagger-ui.html`.

| Modul | Endpointy |
|---|---|
| Účet a přihlášení | `POST /api/users/register`, `POST /api/users/login`, `GET /api/account`, `PUT /api/account/profile`, `PUT /api/account/password`, `POST /api/account/delete` |
| Nastavení | `GET /api/settings`, `PUT /api/settings/update`, `POST` / `DELETE /api/settings/profile-picture` |
| Státy | `GET /api/countries`, `GET /api/countries/{isoCode}` |
| Cesty a fotky | `GET /api/visits/my-visits`, `POST /api/visits/add`, `PUT` / `DELETE /api/visits/{id}`, `POST /api/visits/{id}/photos`, `PUT` / `DELETE /api/visits/{id}/photos/{photoId}`, `GET /api/files/**` (podepsaný odkaz) |
| Úspěchy a gamifikace | `GET /api/achievements`, `GET /api/gamification/level`, `GET /api/gamification/leaderboard` |
| Přátelé a profily | `GET /api/friends`, `GET /api/friends/feed`, `GET` / `POST /api/friends/requests`, `GET /api/friends/requests/count`, `POST /api/friends/requests/{id}/accept`, `DELETE /api/friends/requests/{id}`, `DELETE /api/friends/{userId}`, `GET /api/profiles/search?q=`, `GET /api/profiles/{userId}` |
| Plánované trasy | `GET` / `POST /api/routes`, `GET` / `PUT` / `DELETE /api/routes/{id}`, `POST /api/routes/{id}/complete` |
| Administrace (`ROLE_ADMIN`) | `GET /api/admin/overview`, `GET /api/admin/activity`, `GET /api/admin/users`, `POST` / `DELETE /api/admin/users/{id}/block`, `PUT /api/users/{id}/role`, `DELETE /api/users/{id}`, `GET /api/admin/logins`, `GET /api/admin/photos`, `DELETE /api/admin/photos/{id}`, `GET /api/admin/notes`, `DELETE /api/admin/notes/{tripId}`, `GET /api/admin/actions` |

## 4. Zabezpečení a soukromí

- **Hesla** se ukládají jako BCrypt hash; síla hesla se kontroluje na frontendu i backendu.
- **JWT token** (platnost 24 h) nese e-mail a roli. Filtr token nejdřív ověří, pak zkontroluje, zda účet není zablokovaný.
- **Vlastnictví dat**: služby vždy vyhledávají záznam v kontextu přihlášeného uživatele, cizí cestu, fotku ani trasu nelze číst ani měnit.
- **Soukromí profilu** vyhodnocuje jediné místo (`ProfileVisibility.allows`), používá ho hledání, profily, aktivita přátel i žebříček.
- **Soubory**: typ se určuje podle signatury obsahu (JPEG, PNG, WebP), názvy jsou náhodné (UUID), cesty se kontrolují proti path traversal, soubory se mažou až po potvrzení transakce.
- **Podepsané odkazy**: HMAC-SHA256 nad cestou a okamžikem vypršení, porovnání v konstantním čase.
- **Záznamy**: zásahy administrátorů (`admin_actions`) a pokusy o přihlášení (`login_events`).

## 5. Gamifikace

**Úspěchy** (`AchievementService`) se vyhodnocují podle typu:

| Typ | Pokrok |
|---|---|
| `TOTAL_COUNTRIES` | počet navštívených států |
| `CONTINENT_COUNTRIES` | počet států na zadaných kontinentech |
| `CONTINENTS_VISITED` | počet navštívených kontinentů |
| `TRIPS_TOTAL` | počet cest |
| `PHOTOS_UPLOADED` | počet fotek |
| `LONGEST_TRIP_DAYS` | délka nejdelší cesty ve dnech |
| `REPEAT_VISITS` | nejvyšší počet návštěv jednoho státu |
| `ROUTES_COMPLETED` | počet dokončených plánovaných tras |
| `FRIENDS` | počet přátel |

Vzácnost úspěchu je podíl uživatelů, kteří ho mají: pod 5 % legendární, pod 15 % epický, pod 40 % vzácný, jinak běžný.

**Body a úrovně** (`GamificationService`):

- XP = 100 × státy + 250 × kontinenty + 25 × cesty + 75 × úspěchy + 5 × fotky (nejvýše 100 fotek)
- úroveň *L* vyžaduje celkem 50 · *L* · (*L* − 1) XP, každá další úroveň je o 100 XP dražší
- tituly: Nováček (1), Turista (3), Cestovatel (6), Objevitel (10), Dobrodruh (15), Světoběžník (20), Legenda (30)

Žebříček obsahuje přihlášeného uživatele a jeho přátele, jejichž profil smí vidět; souhrny všech členů se načítají několika agregačními dotazy.

## 6. Návrh uživatelského rozhraní

### Barevná paleta

Rozhraní používá dvě barvy a jejich odstíny. Jedinou další barvou je červená pro chyby a nevratné akce.

| Token | Hodnota | Použití |
|---|---|---|
| `navy-900` | `#021a29` | nejtmavší plochy, tmavý režim |
| `navy-800` | `#042940` | hlavní tmavá barva (karty s gradientem, text na azurové) |
| `navy-700` | `#06456b` | gradienty, ikony |
| `navy-600` | `#0a6a9c` | gradienty, grafy |
| `azure-600` | `#0a8fd1` | přechod mezi tmavou a světlou částí škály |
| `azure-500` | `#2bc3ff` | akcent: primární tlačítka, navštívené státy, aktivní prvky |
| `azure-400`–`azure-200` | `#5cd3ff`, `#8fe0ff`, `#c3efff` | světlé varianty, zvýraznění, jemné pozadí |
| `error` | `#e5484d` | chyby, mazání, blokace |

Neutrální barvy (pozadí, text, oddělovače) mají nádech modré. Tmavý režim přepíná sadu CSS proměnných přes atribut `data-theme` na elementu `<html>`.

### Typografie, tvary a komponenty

- Systémové písmo (SF Pro na zařízeních Apple, Segoe UI Variable na Windows).
- Zaoblení 14 px (ovládací prvky), 22 px (karty), 28 px (velké plochy a dialogy).
- Společné prvky v `src/styles/design.scss`: hlavička stránky s velkým nadpisem, karta, tlačítka, kulatá tlačítka s ikonou, štítky, segmentový přepínač, vyhledávací pole, prázdný stav.
- „Liquid glass“ (průsvitná plocha s rozmazaným pozadím) pro plovoucí spodní lištu a prvky nad fotografiemi.
- Hlavní navigace je plovoucí lišta, která se nedotýká okrajů obrazovky; aktivní položku zvýrazňuje animovaný podklad.
- Animace respektují systémové nastavení „omezit pohyb“.
