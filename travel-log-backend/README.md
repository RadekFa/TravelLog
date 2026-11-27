# TravelLog – backend

Backendová část aplikace **TravelLog** postavená na jazyce Java a frameworku Spring Boot. Zajišťuje autentizaci, správu uživatelů, evidenci navštívených států a vyhodnocování achievementů.

## 1. Databáze
Před spuštěním je nutné mít běžící MySQL server. Databázi, tabulky i počáteční data založí při prvním spuštění **Flyway** z migrací v `src/main/resources`:

* `db/migration/V1__schema.sql` – schéma databáze
* `db/migration/V2__seed_countries.sql` – číselník států (ISO 3166-1 alpha-2)
* `db/migration/V3__seed_achievements.sql` – definice achievementů
* `db/migration/V4__trip_notes_and_photos.sql` – poznámky a fotky u cest
* `migration/V5__ProfilePhotoFiles.java` – migrace v Javě: přesun profilových fotek z DB (base64) do úložiště souborů
* `db/migration/V6__friendships_and_privacy.sql` – přátelství, nastavení soukromí profilu, čas záznamu cesty
* `db/migration/V7__planned_routes.sql` – plánované trasy a jejich zastávky
* `db/migration/V8__admin_actions.sql` – záznam akcí administrátorů (audit log)
* `db/migration/V9__blocking_login_history_achievements.sql` – blokace účtů (`users.blocked_at`), historie přihlášení (`login_events`) a nové kategorie úspěchů
* `db/migration/V10__home_country_and_transport.sql` – domovská země v nastavení a způsob dopravy u cesty
* `db/demo/R__demo_data.sql` – demo uživatelé a cesty pro vývoj (v produkci se nespouští)

Změny schématu se dělají vždy **novou migrací** (`V4__popis.sql`, …), už aplikované migrace se neupravují. Hibernate schéma jen kontroluje proti entitám (`ddl-auto=validate`).

V databázi jsou pouze jazykově nezávislá data. Názvy států, hlavní města, jazyky a texty achievementů překládá frontend podle kódů.

## 2. Spuštění vývojového serveru
Ve složce s `pom.xml`:

```bash
# Windows:
mvnw.cmd spring-boot:run

# Mac/Linux:
./mvnw spring-boot:run
```

## Konfigurace
Nastavení je v `src/main/resources/application.properties`. Citlivé hodnoty se čtou z proměnných prostředí; výchozí hodnoty slouží jen pro lokální vývoj.

| Proměnná | Význam | Výchozí hodnota pro vývoj |
|---|---|---|
| `DB_URL` | JDBC adresa databáze | `jdbc:mysql://localhost:3306/travel_log_db?...` |
| `DB_USERNAME` | uživatel databáze | `root` |
| `DB_PASSWORD` | heslo databáze | `travellog-2026` |
| `JWT_SECRET` | klíč pro podpis JWT tokenů (min. 32 znaků) | vývojový klíč |
| `CORS_ALLOWED_ORIGINS` | adresy frontendu oddělené čárkou | `http://localhost:5173,http://localhost:4173` |
| `STORAGE_ROOT` | adresář pro nahrané soubory (fotky cest) | `uploads` (ve složce backendu) |
| `STORAGE_URL_SECRET` | klíč pro podpis odkazů na soubory | stejný jako `JWT_SECRET` |

### Nahrané soubory
Fotky cest se ukládají do `STORAGE_ROOT/users/{id uživatele}/trips/{id cesty}/`, profilová fotka do `STORAGE_ROOT/users/{id uživatele}/avatar/`, vždy pod názvem vygenerovaným serverem; v DB je jen relativní cesta. Formát se ověřuje podle obsahu souboru (JPEG, PNG, WebP), limit je 10 MB na fotku a 30 fotek na cestu.

Soubory se stahují přes `GET /api/files/...` s **podepsaným odkazem** (HMAC, platnost 1–2 hodiny), který API vrací jen uživateli s přístupem ke cestě. Obrázek v prohlížeči totiž nemůže poslat JWT token. Smazáním cesty nebo uživatele se smažou i jejich soubory, až po úspěšném potvrzení transakce.

Pro nasazení slouží profil `prod` (`--spring.profiles.active=prod`). Nemá žádné výchozí hodnoty – bez nastavených proměnných aplikace nenaběhne – nespouští demo data a vypíná Swagger.

## 3. Dokumentace API (Swagger)
Interaktivní dokumentace API (Swagger / OpenAPI) je po spuštění dostupná na http://localhost:8080/swagger-ui.html.

Testování zabezpečených endpointů přes Swagger:
1. Zavolejte `POST /api/users/login` se svými přihlašovacími údaji.
2. Zkopírujte JWT token z odpovědi serveru.
3. Klikněte na **Authorize**, vložte token a potvrďte. Poté lze volat i endpointy vyžadující přihlášení nebo roli administrátora.

## 4. Architektura

Aplikace je navržena v souladu s principy **vícevrstvé architektury**:

* **Zabezpečení (Security):** Autentizace pomocí **JWT**. Přístup k endpointům je řízen rolemi (`ROLE_USER`, `ROLE_ADMIN`). CORS je nastaven centrálně v `SecurityConfig`.
* **Controller vrstva:** Obsluhuje HTTP požadavky, validuje vstupní DTO a vrací odpovědi (`ResponseEntity`). Chyby zpracovává centrálně `GlobalExceptionHandler`.
* **Service vrstva:** Business logika, např. registrace s hashováním hesel (`BCryptPasswordEncoder`) nebo výpočet a synchronizace achievementů (`AchievementService`).
* **Repository vrstva (DAO):** Spring Data JPA nad MySQL – CRUD operace, stránkování (`Pageable`) a JPQL dotazy pro administrátorské statistiky.
* **Entity:** Třídy mapované na tabulky (`User`, `UserSetting`, `Country`, `UserVisitedCountry`, `Achievement`, `UserAchievement`).
* **Validace:** Standardní Spring validace doplněné o vlastní anotace (síla hesla, cestovatelský cíl).
* **Administrace:** `/api/admin` poskytuje přehled provozu napříč moduly, denní aktivitu (`/activity`), seznam uživatelů se stavem a posledním přihlášením (`/users`), blokaci účtů (`POST`/`DELETE /users/{id}/block`), historii přihlášení (`/logins`), moderaci fotek a poznámek a záznam akcí administrátorů. Každý zásah (smazání, blokace a odblokování uživatele, změna role, smazání fotky, vymazání poznámky) se zapisuje do `admin_actions`; administrátor nemůže smazat, zablokovat ani degradovat sám sebe a jiného administrátora nelze zablokovat. Administrátor jinak používá aplikaci jako běžný cestovatel.
* **Blokace a historie přihlášení:** Zablokovaný účet se nepřihlásí (HTTP 403), jeho platný token přestane fungovat hned (kontrola v `JwtAuthenticationFilter`) a ostatním se v hledání, profilech ani žebříčku nezobrazuje. Pokusy o přihlášení k existujícím účtům (úspěch, špatné heslo, blokace) ukládá `LoginHistoryService` včetně IP adresy a prohlížeče; záznamy starší než 180 dní maže plánovaná úloha.
* **Gamifikace:** `/api/gamification/level` vrací zkušenostní body, úroveň a titul a `/api/gamification/leaderboard` žebříček přihlášeného uživatele a jeho přátel (bez soukromých profilů). Body se neukládají, `GamificationService` je počítá z cest, kontinentů, úspěchů a fotek. Úspěchy (`AchievementService`) zahrnují kromě států a kontinentů i počet cest, fotek, nejdelší cestu, opakované návštěvy, dokončené trasy a přátele a u každého se vrací vzácnost (podíl uživatelů, kteří ho mají).
* **Správa účtu:** `/api/account` umožňuje upravit jméno, uživatelské jméno a datum narození, změnit heslo a zrušit účet (obojí s ověřením současným heslem). E-mail se nemění, protože slouží k přihlášení.
* **Plánování tras:** Trasy (`/api/routes`) vidí jen jejich autor. Dokončení trasy (`POST /api/routes/{id}/complete`) převede zastávky na skutečné cesty; vyžaduje data u všech zastávek a nepřipustí zastávky v budoucnu.
* **Sociální modul a soukromí:** Přátelství (`/api/friends`) a profily ostatních cestovatelů (`/api/profiles`). Nastavení soukromí profilu (`PUBLIC`, `FRIENDS`, `PRIVATE`) se vyhodnocuje na jediném místě (`ProfileVisibility.allows`, používá ho `PeopleMapper`); obsah profilu včetně podepsaných odkazů na fotky se vydá jen oprávněnému uživateli. E-mail se ostatním uživatelům nikdy nezobrazuje ani neprohledává.

## 5. Testování
* **Jednotkové testy** (JUnit 5, Mockito) ověřují logiku služeb: registraci a účty, přátelství a soukromí, plánované trasy, administraci a blokaci, výpočet bodů, úrovní a úspěchů, úložiště souborů a podepisování odkazů.
* **Modelové scénáře** (`scenario/ModelScenariosTest`) spustí celou aplikaci na náhodném portu a ovládají ji přes REST API jako skutečný klient – od registrace po administraci (popis v `dokumentace/testovani.md`).
* Integrační testy používají profil `test` (`src/test/resources/application-test.properties`) a vlastní databázi `travel_log_test`, kterou Flyway před během smaže a znovu vytvoří; vývojová databáze se jich netýká. Vyžadují běžící MySQL, adresu lze změnit proměnnou `TEST_DB_URL`.

```bash
# Windows:
mvnw.cmd test

# Mac/Linux:
./mvnw test
```
