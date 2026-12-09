# Travel Log – zhodnocení a další rozvoj

## 1. Splnění zadání

| Bod zadání | Realizace | Kde |
|---|---|---|
| Analýza existujících řešení | součást textu práce | – |
| Požadavky, architektura, datový model a role | specifikace požadavků (FR-01–FR-39, NFR-01–NFR-08), návrh systému, 33 tabulek v migracích Flyway V1–V36, role cestovatel a administrátor | [specifikace-pozadavku.md](specifikace-pozadavku.md), [navrh-systemu.md](navrh-systemu.md) |
| Správa uživatelských účtů | registrace, přihlášení (JWT), úprava profilu, profilová fotka, změna hesla, zrušení účtu, blokování jiných uživatelů | FR-01, FR-02, FR-28 |
| Interaktivní mapa se statistikami | mapa s obarvenými státy a přechodem na detail, statistiky světa, kontinentů, cest a cíle, cestovní pas, Rok na cestách | FR-05, FR-32, FR-38 |
| Encyklopedické informace o státech | seznam s vyhledáváním a filtry, detail s údaji, místním časem, mapou polohy, nejbližšími státy a počasím | FR-06, FR-07 |
| Vizuální úspěchy | 54 úspěchů v 5 kategoriích s pokrokem a vzácností, oznámení o získání a sdílení do Aktivity; navíc body, úrovně, tituly, žebříček přátel, kvíz, týdenní a měsíční výzvy a odměny za míle | FR-08, FR-09, FR-25, FR-26, FR-30, FR-31 |
| Lokalizace a tmavý režim | 4 jazyky (cs, en, es, de), test úplnosti překladů, tmavý režim pro celou aplikaci včetně administrace, rozložení pro počítač i telefon | FR-13 |
| Sociální modul se sdílením a soukromím | sledování jako na Instagramu (veřejný a soukromý účet, žádosti), přátelé = vzájemné sledování, Aktivita s nastavitelným publikem, reakce a komentáře se zmínkami, upozornění, spolucestující, soukromé zprávy 1:1 i ve skupinách (WebSocket), blokování a nahlašování obsahu | FR-10, FR-11, FR-22, FR-27–FR-29, FR-33–FR-35 |
| Cesty s poznámkami a fotografiemi | poznámky, fotky a videa s popisky, zvětšené zobrazení, podepsané odkazy, odstranění polohy z metadat, deník po dnech s mapou míst, tisk a PDF deníku, rozpočet a balicí seznam | FR-03, FR-04, FR-20, FR-23, FR-24, FR-36 |
| Plánování budoucích tras s vizualizací na mapě | trasy přes více států, mapa s pořadím zastávek, odhad vzdálenosti, převod trasy na cesty, plánované cesty s odpočtem, seznam přání a „Kam příště?“ | FR-12, FR-19, FR-21, FR-37 |
| Administrace s globálními statistikami a nástroji správy | přehled a graf aktivity, správa rolí, blokace a mazání uživatelů, historie přihlášení, fronta nahlášeného obsahu (včetně soukromých zpráv bez přístupu ke zbytku konverzace), záznam akcí | FR-14–FR-17 |
| Testování na modelových scénářích | 26 scénářů nad API, 6 scénářů v prohlížeči, 89 dalších testů backendu a 240 testů frontendu, kontrola přístupnosti (axe) bez nálezů | [testovani.md](testovani.md) |
| Zhodnocení a další rozvoj | tento dokument | – |

## 2. Zhodnocení

**Co se podařilo**

- Všechny funkční body zadání jsou implementované a pokryté automatickými testy; modelové scénáře procházejí aplikaci od HTTP požadavku po databázi i v prohlížeči.
- Databáze obsahuje jen nezbytná data: texty, překlady, obrázky a geografická data jsou ve frontendu, fotky na disku. Body, úrovně, přátelství, upozornění i splněné sny se počítají z dat, takže nemohou vzniknout nekonzistence. Schéma se vyvíjelo jen novými migracemi, i u změn s převodem dat (přechod z přátelství na sledování).
- Ochrana soukromí je navržená centrálně (jedno místo vyhodnocení viditelnosti, oboustranné blokování), e-mail se ostatním nezobrazuje, soubory jsou dostupné jen přes podepsané odkazy s omezenou platností a server z nich odstraňuje polohu. Administrátor nečte soukromé zprávy – vidí jen zprávu, kterou mu účastník nahlásí.
- Herní prvky jsou odolné proti podvádění: kvíz řídí a vyhodnocuje server a otázka neprozradí odpověď, odměny nejde vyzvednout dvakrát díky unikátnímu indexu v databázi a „dnes“ se počítá v časovém pásmu uživatele.
- Administrátor má plný přístup k aplikaci a nástroje, které skutečný provoz potřebuje: blokace s okamžitou platností, historie přihlášení, fronta nahlášeného obsahu a záznam zásahů.
- Jednotný designový systém a společné komponenty (stavy obsahu, modální okna, tlačítka) fungují ve světlém i tmavém režimu, na počítači i telefonu, a automatická kontrola přístupnosti (WCAG 2.1 A a AA) nenašla žádné porušení.
- Aplikace je připravená k nasazení jako veřejná ukázka (Docker, demo účet s noční obnovou, návod v [nasazeni.md](nasazeni.md)).

**Slabší místa**

- Evidence je jen na úrovni států; města a regiony nejsou podporovány (místa v deníku jsou jen popis zápisku).
- Počasí a vyhledání míst se načítají přímo z prohlížeče, takže je IP adresa uživatele vidět službě Open-Meteo a výsledky se neukládají mezi uživateli.
- Aplikace neposílá e-maily: chybí obnova zapomenutého hesla a ověření e-mailu.
- Zprávy v reálném čase fungují jen s jednou instancí backendu (broker v paměti) a upozornění se obnovují dotazováním, ne přes WebSocket.
- Soubory leží na disku serveru, takže nasazení potřebuje trvalé úložiště; na bezplatném hostingu by se nahrané fotky při restartu ztratily.
- Rychlost načítání byla změřena jen ručně (velikost stahovaného JavaScriptu), ne automaticky.

## 3. Další rozvoj

| Oblast | Návrh |
|---|---|
| Účty | obnova hesla a ověření e-mailu, změna e-mailu s potvrzením, dočasné zablokování po opakovaných neúspěšných přihlášeních (data už jsou v `login_events`), export osobních dat |
| Cesty | evidence měst a míst s geokódováním, nastavení viditelnosti u jednotlivých cest, podpora fotek HEIC, generování náhledů fotek pro rychlejší načítání, odstranění metadat i z videí WebM |
| Trasy | sdílení trasy s přáteli a společné plánování, trasa po silnici místo vzdušné vzdálenosti, export do kalendáře |
| Komunita a zprávy | upozornění v reálném čase přes WebSocket, notifikace v prohlížeči (Web Push), sdílený broker zpráv (např. RabbitMQ) pro provoz více instancí |
| Gamifikace | sezónní žebříčky, úspěchy za konkrétní regiony, skutečné odměny od partnerů místo ukázkových kuponů |
| Počasí a data | načítání počasí přes backend s mezipamětí (ochrana IP adresy, méně požadavků), další encyklopedické údaje (svátky, vízové informace) |
| Provoz | objektové úložiště souborů (S3, Cloudflare R2), průběžná integrace s testy v kontejnerech (Testcontainers), měření výkonu (Lighthouse), PWA s offline režimem, oddělení chyb serveru (500) od neplatných požadavků (400) v obsluze výjimek |
