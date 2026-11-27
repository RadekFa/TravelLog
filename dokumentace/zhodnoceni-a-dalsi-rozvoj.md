# Travel Log – zhodnocení a další rozvoj

## 1. Splnění zadání

| Bod zadání | Realizace | Kde |
|---|---|---|
| Analýza existujících řešení | součást textu práce | – |
| Požadavky, architektura, datový model a role | specifikace požadavků (FR-01–FR-17, NFR-01–NFR-08), návrh systému, 12 tabulek v migracích Flyway, role cestovatel a administrátor | [specifikace-pozadavku.md](specifikace-pozadavku.md), [navrh-systemu.md](navrh-systemu.md) |
| Správa uživatelských účtů | registrace, přihlášení (JWT), úprava profilu, profilová fotka, změna hesla, zrušení účtu | FR-01, FR-02 |
| Interaktivní mapa se statistikami | mapa s obarvenými státy a přechodem na detail, statistiky světa, kontinentů, cesty a cíle | FR-05 |
| Encyklopedické informace o státech | seznam s vyhledáváním a filtry, detail s údaji, místním časem, mapou polohy, nejbližšími státy a počasím | FR-06, FR-07 |
| Vizuální úspěchy | 31 úspěchů ve 4 kategoriích s pokrokem a vzácností, oznámení o získání; navíc body, úrovně, tituly a žebříček přátel | FR-08, FR-09 |
| Lokalizace a tmavý režim | 4 jazyky (cs, en, es, de), test úplnosti překladů, tmavý režim pro celou aplikaci včetně administrace | FR-13 |
| Sociální modul se sdílením a soukromím | přátelství, hledání, aktivita přátel, profily, žebříček, tři úrovně viditelnosti profilu | FR-10, FR-11 |
| Cesty s poznámkami a fotografiemi | poznámky, fotky s popisky, zvětšené zobrazení, podepsané odkazy | FR-03, FR-04 |
| Plánování budoucích tras s vizualizací na mapě | trasy přes více států, mapa s pořadím zastávek, odhad vzdálenosti, převod proběhlé trasy na cesty | FR-12 |
| Administrace s globálními statistikami a nástroji správy | přehled a graf aktivity, správa rolí, blokace a mazání uživatelů, historie přihlášení, moderace, záznam akcí | FR-14–FR-17 |
| Testování na modelových scénářích | 8 scénářů nad API, 5 scénářů v prohlížeči, 62 jednotkových testů backendu a 77 frontendu | [testovani.md](testovani.md) |
| Zhodnocení a další rozvoj | tento dokument | – |

## 2. Zhodnocení

**Co se podařilo**

- Všechny funkční body zadání jsou implementované a pokryté automatickými testy; modelové scénáře procházejí aplikaci od HTTP požadavku po databázi i v prohlížeči.
- Databáze obsahuje jen nezbytná data: texty, překlady, obrázky a geografická data jsou ve frontendu, fotky na disku. Body a úrovně se počítají z dat, takže nemohou vzniknout nekonzistence.
- Ochrana soukromí je navržená centrálně (jedno místo vyhodnocení viditelnosti), e-mail se ostatním nezobrazuje, fotky jsou dostupné jen přes podepsané odkazy s omezenou platností.
- Administrátor má plný přístup k aplikaci a nástroje, které skutečný provoz potřebuje: blokace s okamžitou platností, historie přihlášení a záznam zásahů.
- Jednotný designový systém (dvě barvy a jejich odstíny, systémové písmo, společné komponenty) funguje ve světlém i tmavém režimu a na mobilu i desktopu.

**Slabší místa**

- Evidence je jen na úrovni států; města a regiony nejsou podporovány.
- Počasí se načítá přímo z prohlížeče, takže je IP adresa uživatele vidět službě Open-Meteo a výsledky se neukládají mezi uživateli.
- Chybí obnova zapomenutého hesla a ověření e-mailu.
- Aktivita přátel se nestránkuje a oznámení existují jen pro nové žádosti o přátelství.
- Rychlost načítání nebyla měřena automaticky (viz omezení v dokumentu o testování).

## 3. Další rozvoj

| Oblast | Návrh |
|---|---|
| Účty | obnova hesla a ověření e-mailu, změna e-mailu s potvrzením, dočasné zablokování po opakovaných neúspěšných přihlášeních (data už jsou v `login_events`), export osobních dat |
| Cesty | evidence měst a míst s geokódováním, nastavení viditelnosti u jednotlivých cest, podpora fotek HEIC, generování náhledů fotek pro rychlejší načítání |
| Trasy | sdílení trasy s přáteli a společné plánování, trasa po silnici místo vzdušné vzdálenosti, export do kalendáře |
| Sociální modul | oznámení o přijetí žádosti a o aktivitě přátel, stránkování aktivity, komentáře a reakce |
| Gamifikace | časově omezené výzvy (např. „nový kontinent letos“), sezónní žebříčky, úspěchy za konkrétní regiony |
| Počasí a data | načítání počasí přes backend s mezipamětí (ochrana IP adresy, méně požadavků), další encyklopedické údaje (svátky, vízové informace) |
| Provoz | průběžná integrace s testy v kontejnerech (Testcontainers), měření výkonu (Lighthouse), PWA s offline režimem, oddělení chyb serveru (500) od neplatných požadavků (400) v obsluze výjimek |
