# Travel Log – návrh systému (aktualizace)

Tento dokument aktualizuje původní *System Design Document* (`Travel Log - SDD.pdf`) podle výsledné implementace: architekturu, datový model, API, zabezpečení, gamifikaci a designový systém.

## 1. Architektura

Aplikace je rozdělená na samostatný frontend (SPA) a backend (REST API a WebSocket) nad relační databází.

| Vrstva | Technologie | Odpovědnost |
|---|---|---|
| Frontend | React 19, TypeScript, Vite, SCSS, react-router, react-simple-maps, framer-motion, recharts, STOMP klient (`@stomp/stompjs`) | uživatelské rozhraní, překlady, výpočty pro zobrazení (statistiky, rozsahy dat, přepočet měn, souhrn roku), komunikace s API |
| Backend | Spring Boot 4 (Java 17), Spring Security, Spring Data JPA, Flyway, Spring WebSocket (STOMP) | business logika, autorizace, validace, výpočet úspěchů a bodů, kvíz a odměny, doručování zpráv, ukládání souborů |
| Databáze | MySQL 8 | uživatelská data a nezbytná referenční data (33 tabulek) |
| Souborové úložiště | lokální disk (adresář `app.storage.root`) | fotky a videa z cest, obrázky ve zprávách, profilové fotky |
| Komunikace v reálném čase | WebSocket (STOMP, vestavěný broker v paměti) | doručení nových zpráv, reakcí, smazání a „píše…“ |
| Externí služby (z prohlížeče, bez klíče) | Open-Meteo (počasí, vyhledání míst), ExchangeRate-API (kurzy měn) | aktuální počasí a předpověď, návrhy měst v deníku, přepočet výdajů na měnu rozpočtu |

Backend je členěný do vrstev controller → service → repository → entity. Chyby převádí na jednotné odpovědi `GlobalExceptionHandler` (400 neplatný požadavek, 401 nepřihlášený, 403 bez oprávnění, 404 nenalezeno, 413 příliš velký soubor).

Pro veřejnou ukázku má backend demo režim (`DEMO_ENABLED`): přihlášení do sdíleného ukázkového účtu bez hesla a každodenní obnova ukázkových dat. Prvního administrátora vytvoří backend při startu z proměnných prostředí (`ADMIN_EMAIL`, `ADMIN_PASSWORD`). Postup nasazení popisuje [nasazeni.md](nasazeni.md).

### Rozhodnutí o návrhu

| Rozhodnutí | Důvod |
|---|---|
| Texty, překlady a obrázky států jsou ve frontendu (`src/data/locales/{cs,en,es,de}.ts`), databáze obsahuje jen kódy (ISO kód státu, kód kontinentu, měny, úspěchu, nálady, kategorie). Výjimkou jsou názvy hlavních měst pro kvíz, které má i server (generují se z překladů, shodu hlídá test). | Databáze drží jen nezbytná data; přidání jazyka nevyžaduje změnu databáze. |
| Souřadnice a časová pásma hlavních měst jsou statický soubor ve frontendu (vygenerovaný z Open-Meteo Geocoding). | Geografická data se nemění a nepatří do uživatelské databáze. |
| Fotky, videa a obrázky ve zprávách se ukládají na disk, v databázi je jen relativní cesta; klient dostává podepsané odkazy s omezenou platností. | Databáze nebobtná o binární data; `<img>` a `<video>` nepotřebují token a odkaz nelze zneužít po vypršení ani pozměnit. |
| Body a úrovně se neukládají, počítají se z aktuálních dat. | Nemohou se rozejít se skutečností (např. po smazání cesty). |
| Úspěchy se ukládají jen s okamžikem získání a po každé změně dat se synchronizují. | Datum získání je historický údaj, splnění podmínky se vždy přepočítá. |
| Upozornění se neukládají, skládají se dotazem z lajků, komentářů, zmínek, sledování, spolucestujících a nahlášení. Ukládá se jen okamžik posledního otevření (`users.notifications_seen_at`). | Žádná duplicita dat; smazaný lajk sám zmizí i z upozornění. |
| Sledování jako na Instagramu (řádek v `follows` pro každý směr). Přátelé se neukládají, jsou to dvojice se vzájemným schváleným sledováním. | Odpovídá modelu, který uživatelé znají, a jednosměrný vztah jde rozšířit (počty sledujících, žádosti) bez další tabulky. |
| Den podle uživatele: denní odměny a výzvy počítají „dnes“ v časovém pásmu z hlavičky `X-Time-Zone` (`UserTime`). Neplatné pásmo nebo posun mimo −12 až +14 h znamená pásmo serveru. | Cestovateli se den přepne podle místa, kde právě je, ne podle nastavení účtu. |
| Kvíz řídí server: sestaví kolo, drží ho v `quiz_rounds` a hráči posílá otázky bez kódu správného státu (vlajku jako obrázek z vlastního endpointu, u hlavních měst hotové názvy). Hráč odpovídá pořadím možnosti. | Odpověď nejde vyčíst z požadavku a skóre ani časový limit nejde podvrhnout. |
| Administrátor je cestovatel s rozšířeným oprávněním. | Jeden typ účtu, administrátor může aplikaci normálně používat. |
| Blokace účtu je sloupec `blocked_at`, kontroluje se při přihlášení, v JWT filtru i při připojení WebSocketu. | Blokace platí okamžitě, i pro již vydaný token. |
| Mapa je TopoJSON z Natural Earth 1 : 50 m (`public/world.topo.json`, vytváří `scripts/build-map.cjs`), zjednodušený na ~200 kB. | Sdílené hranice se po zjednodušení ani při přiblížení nerozejdou; mapa obsahuje i mikrostáty. |
| Animace přiblížení na stránce Kam příště? mění jen SVG transformaci skupiny s mapou. | Změna polohy mapy v knihovně v každém snímku animace by zahltila React vnořenými aktualizacemi. |
| Volba oslavy po uložení cesty a koncepty zpráv se pamatují v prohlížeči (localStorage). | Jsou to předvolby a rozpracovaný text jednoho zařízení, do databáze nepatří. |
| Počasí, vyhledání míst a kurzy měn se načítají přímo z prohlížeče; počasí se 15 minut drží v paměti, kurzy 6 h v prohlížeči. | Služby nevyžadují klíč; jednodušší architektura. Nevýhodou je, že IP adresa uživatele je vidět poskytovatelům služeb (viz další rozvoj). |

## 2. Datový model

Schéma vytváří migrace Flyway `V1`–`V36`; Hibernate ho při startu jen kontroluje (`ddl-auto=validate`). Databáze má 33 tabulek.

### 2.1 Uživatelé a referenční data

| Tabulka | Obsah | Klíčové vazby a omezení |
|---|---|---|
| `users` | e-mail, heslo (BCrypt), přezdívka, jméno, datum narození, role, okamžik registrace, blokace a posledního otevření upozornění | unikátní e-mail a přezdívka |
| `user_settings` | cestovatelský cíl, oznámení, tmavý režim, jazyk, viditelnost profilu (`PUBLIC` / `FOLLOWERS` / `PRIVATE`, výchozí `FOLLOWERS`), publikum aktivity (`ONLY_ME` / `FOLLOWERS` / `EVERYONE`, výchozí `FOLLOWERS`), cesta k profilové fotce, domovská země | 1 : 1 k `users`; domovská země je cizí klíč na `countries` |
| `countries` | ISO kód, kontinent, počet obyvatel, rozloha, kód měny (196 států) | referenční data |
| `achievements` | kód, typ vyhodnocení, požadovaná hodnota, cílové kontinenty (54 úspěchů) | referenční data |
| `user_achievements` | získaný úspěch, okamžik získání, okamžik a popisek sdílení do Aktivity | unikátní dvojice uživatel – úspěch |

### 2.2 Cesty a jejich obsah

| Tabulka | Obsah | Klíčové vazby a omezení |
|---|---|---|
| `user_visited_countries` | cesta: uživatel, stát, příjezd, odjezd, poznámka, způsob dopravy, plánovaný rozpočet (částka a měna), trasa, ze které vznikla, okamžik zápisu | `CHECK` odjezd ≥ příjezd, povolené hodnoty dopravy, rozpočet buď celý (částka > 0 i měna), nebo žádný; stát `ON DELETE RESTRICT`; trasa `ON DELETE SET NULL` |
| `trip_photos` | fotka nebo video: relativní cesta k souboru, typ, velikost, popisek, zápisek deníku | N : 1 k cestě, mazání kaskádou; zápisek `ON DELETE SET NULL` (po smazání zápisku soubor zůstane v galerii) |
| `trip_entries` | zápisek deníku: den, nadpis, text, nálada, místo (název, zeměpisná šířka a délka), okamžik zápisu | N : 1 k cestě, mazání kaskádou; `CHECK` povolené nálady a souřadnice buď obě, nebo žádná |
| `trip_expenses` | výdaj: kategorie, částka, měna, poznámka, okamžik | N : 1 k cestě, mazání kaskádou; `CHECK` povolené kategorie a částka > 0 |
| `trip_packing_items` | položka balicího seznamu: kategorie, kód položky ze šablony nebo vlastní text, sbaleno | N : 1 k cestě, mazání kaskádou; `CHECK` právě jedno z `item_code` a `label`, povolené kategorie |
| `trip_companions` | označený spolucestující, okamžik | unikátní dvojice cesta – uživatel; mazání kaskádou |
| `wishlist_items` | stát na seznamu přání, okamžik přidání | unikátní dvojice uživatel – stát; stát je cizí klíč na `countries` |
| `planned_routes` | název, plánovaný začátek a konec, poznámka, okamžik dokončení | N : 1 k `users` |
| `route_stops` | pořadí, stát, příjezd a odjezd | N : 1 k trase, mazání kaskádou |

### 2.3 Sociální část

| Tabulka | Obsah | Klíčové vazby a omezení |
|---|---|---|
| `follows` | sledující, sledovaný, stav (schváleno / žádost), okamžik vytvoření a schválení | unikátní dvojice ve směru sledující → sledovaný; `CHECK` stav a nelze sledovat sám sebe |
| `user_blocks` | blokující, blokovaný, okamžik | unikátní dvojice; `CHECK` nelze blokovat sám sebe; mazání kaskádou s oběma účty |
| `trip_likes` | lajk cesty: cesta, uživatel, okamžik | unikátní dvojice cesta – uživatel; mazání kaskádou s cestou i účtem |
| `trip_comments` | text (max. 500 znaků), autor, okamžik vytvoření a úpravy, nadřazený komentář, adresát odpovědi | N : 1 k cestě, mazání kaskádou; `parent_id` kaskádou (se smazaným komentářem zmizí odpovědi); `reply_to_user_id` `ON DELETE SET NULL` |
| `comment_likes` | lajk komentáře | unikátní dvojice komentář – uživatel; mazání kaskádou |
| `comment_mentions` | označený uživatel v komentáři (`@jméno`) | unikátní dvojice komentář – uživatel; mazání kaskádou s komentářem |
| `content_reports` | nahlašující, typ (cesta, komentář, zpráva) a ID cíle, cesta (u zprávy prázdná), autor obsahu, důvod, podrobnosti, okamžik a výsledek vyřízení, vyřizující | unikátní trojice nahlašující – typ – cíl; `CHECK` typ, důvod a výsledek; s cestou zaniknou i nahlášení; vyřizující `ON DELETE SET NULL` |

### 2.4 Zprávy

| Tabulka | Obsah | Klíčové vazby a omezení |
|---|---|---|
| `conversations` | typ (osobní / skupina), název skupiny, klíč osobní konverzace, zakladatel, okamžik poslední zprávy | unikátní `direct_key` („menší_id:větší_id“), mezi dvěma lidmi nejvýš jedna osobní konverzace; zakladatel `ON DELETE SET NULL` |
| `conversation_members` | účastník, stav (aktivní / žádost o zprávu), okamžik vstupu, poslední přečtená zpráva | unikátní dvojice konverzace – uživatel; mazání kaskádou s konverzací i účtem |
| `messages` | odesílatel, text (max. 2 000 znaků), sdílená cesta, citovaná zpráva, okamžik odeslání a smazání | N : 1 ke konverzaci, mazání kaskádou; sdílená cesta a citovaná zpráva `ON DELETE SET NULL` |
| `message_images` | cesta k obrázku, pořadí v albu | unikátní dvojice zpráva – pořadí; mazání kaskádou se zprávou |
| `message_reactions` | kód reakce (`HEART`, `LAUGH`…), uživatel, okamžik | unikátní dvojice zpráva – uživatel (nejvýš jedna reakce na zprávu) |

### 2.5 Hra a odměny

| Tabulka | Obsah | Klíčové vazby a omezení |
|---|---|---|
| `quiz_rounds` | rozehrané kolo kvízu: režim, otázky, počet zodpovězených a správných, začátek aktuální otázky | N : 1 k `users`; dohrané kolo se maže, zůstane jen záznam v `quiz_results` |
| `quiz_results` | výsledek kola: režim, skóre, počet otázek, okamžik | N : 1 k `users`; `CHECK` režim a 0 ≤ skóre ≤ počet, počet 5–20 |
| `user_challenges` | splněná výzva: kód, začátek období, okamžik splnění | unikátní trojice uživatel – kód – období |
| `mile_transactions` | pohyb mílí: částka (kladná připsání, záporná útrata), důvod, odkaz (`ref`), okamžik | unikátní trojice uživatel – důvod – `ref` (tutéž odměnu nejde vyzvednout dvakrát); `CHECK` povolené důvody |
| `reward_purchases` | kód odměny, cena, ukázkový kód kuponu a platnost, okamžik | N : 1 k `users`; `CHECK` cena > 0 |

### 2.6 Administrace

| Tabulka | Obsah | Klíčové vazby a omezení |
|---|---|---|
| `admin_actions` | administrátor, akce, cíl, popis, okamžik | jméno administrátora se ukládá i jako text, záznam přežije smazání účtu; u nahlášené zprávy se ukládá jen autor, ne obsah |
| `login_events` | uživatel, výsledek (úspěch, špatné heslo, blokace), IP adresa, prohlížeč, okamžik | mazání po 180 dnech |

Demo data (`db/demo/R__demo_data.sql`) se nahrávají jen ve vývoji a v demo režimu, do produkce ani do testů ne.

### 2.7 Vývoj schématu

Schéma se mění jen novými migracemi, použitá migrace se nikdy neupravuje. Migrace `V1`–`V10` vytvořily základ aplikace (uživatelé, nastavení, státy, cesty, fotky, úspěchy, přátelství, trasy, administrace). Další migrace přidávaly funkce:

| Migrace | Co mění | Proč (účel funkce) |
|---|---|---|
| `V11__trip_diary` | nová tabulka `trip_entries`; `trip_photos` + `entry_id`; 7 úspěchů za deník | deník cesty po dnech (nálada, místo se souřadnicemi pro mapu), fotky u zápisků |
| `V12__wishlist` | nová tabulka `wishlist_items`; 3 úspěchy | seznam přání; splnění snu se počítá z cest, neukládá se |
| `V13__trip_route_link` | `user_visited_countries` + `route_id` (`ON DELETE SET NULL`) | cesta si pamatuje trasu, ze které vznikla; po smazání trasy cesta zůstane |
| `V14__trip_reactions` | nové tabulky `trip_likes`, `trip_comments`; 2 úspěchy | lajky a komentáře k cestám |
| `V15__trip_budget` | `user_visited_countries` + `budget_amount`, `budget_currency`; nová tabulka `trip_expenses`; 2 úspěchy | rozpočet a výdaje v původní měně; přepočet dělá frontend, kurzy se neukládají |
| `V16__packing_list` | nová tabulka `trip_packing_items`; 1 úspěch | balicí seznam: položka ze šablony (kód) nebo vlastní text |
| `V17__quiz_and_challenges` | nové tabulky `quiz_results`, `user_challenges`; 6 úspěchů | kvíz (ukládá se výsledek kola) a výzvy (definice v kódu, ukládá se jen splnění) |
| `V18__activity_audience` | `user_settings` + `activity_audience` | komu se v Aktivitě ukazují nové cesty a úspěchy |
| `V19__activity_audience_only_me` | `CHECK` u `activity_audience` + `ONLY_ME` | aktivitu nesdílet nikomu |
| `V20__video_achievements` | 2 úspěchy (`VIDEOS_UPLOADED`) | videa mají vlastní úspěchy, nepočítají se do fotek |
| `V21__user_blocks_and_comment_edits` | nová tabulka `user_blocks`; `trip_comments` + `edited_at` | vzájemné blokování uživatelů (jiné než blokace účtu administrátorem z V9); úprava komentáře |
| `V22__comment_replies_and_likes` | `trip_comments` + `parent_id`; nová tabulka `comment_likes` | odpovědi (vlákno o jedné úrovni) a lajky komentářů |
| `V23__notifications_seen` | `users` + `notifications_seen_at`; `trip_comments` + `reply_to_user_id` (s doplněním dat) | počet nepřečtených upozornění (upozornění se neukládají); komu míří odpověď |
| `V24__achievement_sharing` | `user_achievements` + `shared_at`, `share_note` | úspěch se ukáže v Aktivitě jen po výslovném sdílení |
| `V25__rewards` | nové tabulky `mile_transactions`, `reward_purchases` | míle jako kniha pohybů a obchod s odměnami |
| `V26__quiz_rounds` | nová tabulka `quiz_rounds` | kvíz řízený serverem: otázky vybírá a vyhodnocuje server, klient neposílá skóre |
| `V27__recap_shares` | nová tabulka `recap_shares` | sdílení shrnutí roku do Aktivity (ve V32 odstraněno) |
| `V28__content_reports` | nová tabulka `content_reports` | nahlašování obsahu (cesta, komentář) a vyřízení administrátorem |
| `V29__trip_companions` | nová tabulka `trip_companions` | spolucestující u cesty |
| `V30__comment_mentions` | nová tabulka `comment_mentions` | označení `@jméno` v komentářích |
| `V31__follows` | nová tabulka `follows` s převodem dat z `friendships`; `DROP TABLE friendships`; nové hodnoty `profile_visibility` a `activity_audience` | přechod z přátelství na sledování jako na Instagramu |
| `V32__drop_recap_shares` | `DROP TABLE recap_shares` | velké shrnutí roku bylo z aplikace odebráno (zůstala karta na profilu počítaná ve frontendu) |
| `V33__messages` | nové tabulky `conversations`, `conversation_members`, `messages` | soukromé zprávy 1 : 1 i skupinové, žádosti o zprávu, stav přečtení |
| `V34__message_images` | nová tabulka `message_images` (s přesunem dat); `messages` − `image_path` | více obrázků v jedné zprávě (album) |
| `V35__message_replies_reactions` | `messages` + `reply_to_id`, `deleted_at`; nová tabulka `message_reactions` | odpověď s citací, smazání vlastní zprávy, reakce |
| `V36__message_reports` | `content_reports`: `trip_id` smí být prázdné, `CHECK` typu cíle + `MESSAGE` | nahlášení soukromé zprávy (zpráva nepatří k cestě) |

Odstraněné tabulky a sloupce:

- `friendships` (V31): nesměrové přátelství nahradilo sledování v `follows`. Převod dat: přijaté přátelství → dvě schválená sledování; čekající žádost → u veřejného profilu schválené sledování, jinak žádost `REQUESTED`.
- `recap_shares` (vytvořena ve V27, smazána ve V32): odebrané sdílení shrnutí roku.
- `messages.image_path` (V34): jeden obrázek nahradila tabulka `message_images`; dosavadní obrázky se přesunuly jako první obrázek zprávy.

### 2.8 Rozhodnutí v datovém modelu

- **V databázi jen nutná data.** Nálady, kategorie výdajů a balení, položky šablony balicího seznamu, kódy odměn, úspěchů a reakcí se ukládají jako kódy, texty a emoji dodává frontend. Kurzy měn, splnění snu ze seznamu přání ani upozornění se neukládají (počítají se), přátelství se odvozuje ze vzájemného sledování, definice výzev a denních úkolů jsou v kódu.
- **Ochrana proti dvojímu vyzvednutí odměny přímo v databázi.** Unikátní `(user_id, reason, ref)` v `mile_transactions`, kde `ref` je den, případně den a kód úkolu. Míle jsou kniha pohybů (zůstatek = součet), ne přepisovaný sloupec.
- **Kvíz bez možnosti podvádět.** `quiz_rounds` drží otázky a průběh kola na serveru (včetně začátku otázky kvůli časovému limitu), klient neposílá skóre.
- **`CHECK` „buď, anebo“.** Souřadnice zápisku, rozpočet (částka i měna, nebo nic), položka balicího seznamu (právě jedno z `item_code` / `label`); sebe nelze blokovat ani sledovat.
- **Jedinečnost dvojic unikátními indexy.** Lajky, označení, spolucestující, přání, blokace, sledování, reakce na zprávu, nahlášení. Osobní konverzace je jedinečná díky `direct_key`.
- **Promyšlené mazání.** Obsah cesty se maže kaskádou s cestou. Kde má záznam přežít, je `ON DELETE SET NULL`: fotka bez zápisku, cesta bez trasy, zpráva bez sdílené cesty nebo citace, konverzace bez zakladatele, nahlášení bez vyřizujícího.
- **Omezení MySQL.** U `messages` nemůže být `CHECK` „aspoň text, obrázek nebo cesta“, protože MySQL nedovolí kontrolní podmínku nad sloupcem s cizím klíčem `ON DELETE SET NULL`. Pravidlo hlídá aplikace. Smazaná zpráva se nemaže fyzicky (`deleted_at`), aby v konverzaci zůstalo „Zpráva byla smazána“.
- **Migrace s převodem dat.** V23, V31 a V34 ukazují, že se schéma vyvíjí jen novými migracemi bez ztráty dat. Odebraná funkce se uklidí novou migrací (V27 → V32).

## 3. REST API

Všechny endpointy kromě registrace, přihlášení, přihlášení do ukázky a podepsaných odkazů na soubory vyžadují JWT token v hlavičce `Authorization`. Interaktivní dokumentace (Swagger) je ve vývojovém prostředí na `/swagger-ui.html`.

| Modul | Endpointy |
|---|---|
| Účet a přihlášení | `POST /api/users/register`, `POST /api/users/login`, `GET /api/users/username-available`, `GET /api/account`, `PUT /api/account/profile`, `PUT /api/account/password`, `POST /api/account/delete` |
| Veřejná ukázka | `POST /api/users/demo?language=cs` – přihlášení do ukázkového účtu bez hesla, existuje jen s `DEMO_ENABLED=true` (jinak 404) |
| Nastavení | `GET /api/settings`, `PUT /api/settings/update`, `POST` / `DELETE /api/settings/profile-picture` |
| Státy | `GET /api/countries`, `GET /api/countries/{isoCode}` |
| Cesty, fotky a videa | `GET /api/visits/my-visits`, `POST /api/visits/add`, `PUT` / `DELETE /api/visits/{id}`, `POST /api/visits/{id}/photos`, `PUT` / `DELETE /api/visits/{id}/photos/{photoId}`, `GET /api/files/**` (podepsaný odkaz) |
| Cesty – deník | `POST /api/visits/{id}/entries`, `PUT` / `DELETE /api/visits/{id}/entries/{entryId}` |
| Cesty – rozpočet | `PUT /api/visits/{id}/budget`, `POST /api/visits/{id}/expenses`, `DELETE /api/visits/{id}/expenses/{expenseId}` |
| Cesty – balicí seznam | `POST /api/visits/{id}/packing`, `PUT` / `DELETE /api/visits/{id}/packing/{itemId}` |
| Cesty – spolucestující | `PUT /api/visits/{id}/companions`, `DELETE /api/visits/{id}/companions/me`, `GET /api/visits/tagged` |
| Seznam přání | `GET /api/wishlist`, `PUT` / `DELETE /api/wishlist/{countryCode}` |
| Plánované trasy | `GET` / `POST /api/routes`, `GET` / `PUT` / `DELETE /api/routes/{id}`, `POST /api/routes/{id}/complete` |
| Sledování | `POST` / `DELETE /api/follows/{userId}`, `POST /api/follows/requests/{userId}/approve`, `DELETE /api/follows/followers/{userId}`, `GET /api/follows/requests`, `GET /api/follows/requests/count`, `GET /api/follows/followers`, `GET /api/follows/following`, `GET /api/follows/counts` |
| Přátelé a Aktivita | `GET /api/friends`, `GET /api/friends/feed` (rozsah a kurzor `before`), `GET /api/friends/feed/mine` |
| Profily | `GET /api/profiles/search?q=`, `GET /api/profiles/{userId}`, `GET /api/profiles/trips/{tripId}`, `GET /api/profiles/trips/{tripId}/owner` |
| Blokování | `GET /api/blocks`, `PUT` / `DELETE /api/blocks/{userId}` |
| Reakce | `GET /api/trips/{tripId}/reactions`, `PUT` / `DELETE /api/trips/{tripId}/like`, `POST /api/trips/{tripId}/comments`, `PUT` / `DELETE /api/trips/{tripId}/comments/{commentId}`, `PUT` / `DELETE /api/trips/{tripId}/comments/{commentId}/like`, `GET /api/trips/{tripId}/mention-candidates` |
| Upozornění | `GET /api/notifications`, `POST /api/notifications/seen` |
| Zprávy | `GET /api/conversations`, `GET /api/conversations/unread`, `GET /api/conversations/{id}`, `POST /api/conversations/direct/{userId}`, `POST /api/conversations/groups`, `POST /api/conversations/{id}/members`, `PUT /api/conversations/{id}/name`, `DELETE /api/conversations/{id}/members/me`, `POST /api/conversations/{id}/accept`, `POST /api/conversations/{id}/decline`, `GET` / `POST /api/conversations/{id}/messages`, `DELETE /api/conversations/{id}/messages/{messageId}`, `PUT` / `DELETE /api/conversations/{id}/messages/{messageId}/reaction`, `POST /api/conversations/{id}/read` |
| WebSocket (STOMP) | spojení `/ws` (JWT v rámci `CONNECT`), klient odebírá `/user/queue/chat` (nové zprávy, reakce, smazání, „píše…“), posílá `/app/typing` |
| Nahlášení | `POST /api/reports` |
| Úspěchy a gamifikace | `GET /api/achievements`, `PUT` / `DELETE /api/achievements/{code}/share`, `GET /api/gamification/level`, `GET /api/gamification/leaderboard` |
| Kvíz a výzvy | `POST /api/quiz/rounds`, `GET /api/quiz/rounds/{id}/flags/{index}`, `POST /api/quiz/rounds/{id}/answers`, `GET /api/quiz/stats`, `GET /api/challenges` |
| Odměny | `GET /api/rewards`, `POST /api/rewards/checkin`, `POST /api/rewards/wheel/spin`, `POST /api/rewards/quests/{code}/claim`, `POST /api/rewards/quests/bonus/claim`, `POST /api/rewards/shop/{code}/buy` |
| Administrace (`ROLE_ADMIN`) | `GET /api/admin/overview`, `GET /api/admin/activity`, `GET /api/admin/users`, `POST` / `DELETE /api/admin/users/{id}/block`, `PUT /api/users/{id}/role`, `DELETE /api/users/{id}`, `GET /api/admin/logins`, `GET /api/admin/reports`, `GET /api/admin/reports/count`, `POST /api/admin/reports/{targetType}/{targetId}/resolve`, `GET /api/admin/photos`, `DELETE /api/admin/photos/{id}`, `GET /api/admin/notes`, `DELETE /api/admin/notes/{tripId}`, `GET /api/admin/actions` |

Hlavička `X-Time-Zone` (časové pásmo prohlížeče, např. `Europe/Prague`) se posílá u odměn a výzev.

## 4. Zabezpečení a soukromí

- **Hesla** se ukládají jako BCrypt hash; síla hesla se kontroluje na frontendu i backendu.
- **JWT token** (platnost 24 h) nese e-mail a roli. Filtr token nejdřív ověří, pak zkontroluje, zda účet není zablokovaný.
- **Vlastnictví dat**: služby vždy vyhledávají záznam v kontextu přihlášeného uživatele, cizí cestu, fotku, trasu, rozpočet ani balicí seznam nelze číst ani měnit.
- **Soukromí profilu** vyhodnocuje jediné místo (`ProfileVisibility.allows`), používá ho hledání, profily, cesty, Aktivita, žebříček i reakce. Obsah jen pro sledující se nikdy neukáže neschváleným ani zmíněným (`@jméno`), kteří cestu vidět nesmí: dostanou upozornění bez textu a uvidí zamčenou cestu.
- **Blokování mezi uživateli** (`user_blocks`) platí oboustranně: zruší sledování, zablokovaní navzájem nevidí profil, cesty ani reakce a nemohou si psát.
- **Soubory**: typ se určuje podle signatury obsahu (JPEG, PNG, WebP, MP4, MOV, WebM), názvy jsou náhodné (UUID), cesty se kontrolují proti path traversal. Soubory se mažou až po potvrzení transakce, při zrušené transakci se nový soubor uklidí.
- **Odstranění metadat na serveru**: z obrázků (`ImageMetadata`) se vystřihnou bloky s metadaty (EXIF včetně polohy, XMP, IPTC, komentáře, data za koncem obrázku), obrazová data se nemění a barevný profil ICC zůstane. Ve videích MP4/MOV (`VideoMetadata`) se boxy `udta`, `meta` a XMP přejmenují na `free` a přepíšou nulami. Mazání by posunulo data videa a rozbilo odkazy v tabulkách stop; přepsáním se zachová velikost i odkazy a není potřeba ffmpeg. Prohlížeč fotky čistí už před nahráním (překreslení přes canvas), server je pojistka pro jiné klienty.
- **Podepsané odkazy**: HMAC-SHA256 nad cestou a okamžikem vypršení (platnost 60 minut), porovnání v konstantním čase.
- **WebSocket**: JWT se ověřuje v rámci `CONNECT` (prohlížeč u WebSocketu neumí poslat hlavičku `Authorization`), zablokovaný účet se odmítne a odebírat jde jen vlastní frontu `/user/queue/…`.
- **Soukromé zprávy**: administrátor je nečte. Účastník může cizí zprávu nahlásit a administrátor pak vidí jen tuto zprávu, ne zbytek konverzace; do záznamu akcí jde jen autor, ne obsah.
- **Kvíz** neposílá kód správné odpovědi (viz rozhodnutí o návrhu).
- **CORS** je povolený jen pro adresy frontendu.
- **Záznamy**: zásahy administrátorů (`admin_actions`), pokusy o přihlášení (`login_events`) a nahlášený obsah s výsledkem vyřízení (`content_reports`).

## 5. Zprávy

Konverzace je osobní (jedinečná díky `direct_key`) nebo skupinová (zakladatel a 2–20 přátel). Členství nese stav (aktivní / žádost o zprávu) a poslední přečtenou zprávu, z níž se počítají nepřečtené a „Přečteno“. Přátelé si píšou rovnou, ostatním přijde žádost o zprávu, kterou příjemce přijme nebo odmítne. Odesílání a historie (po 40 zprávách) jdou přes REST, nové zprávy, reakce, smazání a „píše…“ doručuje WebSocket do fronty příjemce. Vestavěný broker v paměti stačí pro jednu instanci backendu; pro víc instancí by byl potřeba externí broker.

## 6. Gamifikace

**Úspěchy** (`AchievementService`): 54 úspěchů v pěti kategoriích (objevování, regiony, cesty, deník, komunita). Vyhodnocují se podle typu:

| Typ | Pokrok |
|---|---|
| `TOTAL_COUNTRIES` | počet navštívených států |
| `CONTINENT_COUNTRIES` | počet států na zadaných kontinentech |
| `CONTINENTS_VISITED` | počet navštívených kontinentů |
| `TRIPS_TOTAL` | počet cest |
| `PHOTOS_UPLOADED` | počet fotek |
| `VIDEOS_UPLOADED` | počet videí (nepočítají se do fotek) |
| `LONGEST_TRIP_DAYS` | délka nejdelší cesty ve dnech |
| `REPEAT_VISITS` | nejvyšší počet návštěv jednoho státu |
| `ROUTES_COMPLETED` | počet dokončených plánovaných tras |
| `FRIENDS` | počet přátel (vzájemné sledování) |
| `DIARY_ENTRIES` | počet zápisků v deníku |
| `DIARY_COMPLETE_TRIPS` | počet cest (aspoň 3 dny) popsaných den po dni |
| `CITIES_VISITED` | počet různých míst v deníku |
| `WISHLIST_SIZE` | počet států na seznamu přání |
| `DREAMS_FULFILLED` | počet splněných snů (cesta do státu ze seznamu přání) |
| `LIKES_RECEIVED` | počet lajků u vlastních cest |
| `COMMENTS_WRITTEN` | počet komentářů u cest ostatních |
| `EXPENSES_RECORDED` | počet zapsaných výdajů |
| `EXPENSE_TRIPS` | počet cest s vedenými výdaji |
| `PACKED_TRIPS` | počet cest s celým sbaleným balicím seznamem (aspoň 5 položek) |
| `QUIZ_ROUNDS`, `QUIZ_PERFECT`, `QUIZ_CORRECT` | odehraná kola kvízu, kola bez chyby, správné odpovědi celkem |
| `CHALLENGES_COMPLETED` | počet splněných výzev |

Vzácnost úspěchu je podíl uživatelů, kteří ho mají: pod 5 % legendární, pod 15 % epický, pod 40 % vzácný, jinak běžný.

**Body a úrovně** (`GamificationService`):

- XP = 100 × státy + 250 × kontinenty + 25 × cesty + 75 × úspěchy + 5 × fotky (nejvýše 100 fotek) + 10 × zápisky v deníku (nejvýše 200) + 20 × různá místa v deníku + 50 × splněné sny + 50 × splněné výzvy
- úroveň *L* vyžaduje celkem 50 · *L* · (*L* − 1) XP, každá další úroveň je o 100 XP dražší
- tituly: Nováček (1), Turista (3), Cestovatel (6), Objevitel (10), Dobrodruh (15), Světoběžník (20), Legenda (30)
- plánovaná cesta se do bodů, úspěchů a statistik počítá až od dne příjezdu

Žebříček obsahuje přihlášeného uživatele a jeho přátele, jejichž profil smí vidět; souhrny všech členů se načítají několika agregačními dotazy.

**Výzvy** (`ChallengeService`): každý týden 3 výzvy z osmi a 2 měsíční výzvy, stejné pro všechny. Definice jsou v kódu, pokrok se počítá z dat vzniklých v daném období, ukládá se jen splnění (`user_challenges`).

**Míle** jsou samostatná měna pro odměny a body nemění. Denní odměna v sedmidenním cyklu, kolo štěstí (výsledek losuje server podle vah), denní úkoly a obchod s ukázkovými kupony. Zůstatek je součet pohybů v `mile_transactions`.

## 7. Návrh uživatelského rozhraní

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
| `error` | `#c2292e` | chyby, mazání, blokace (kontrast 5,7 : 1 na bílé; text v tmavém režimu `#ff7b7f`) |

Neutrální barvy (pozadí, text, oddělovače) mají nádech modré. Tmavý režim přepíná sadu CSS proměnných přes atribut `data-theme` na elementu `<html>`.

### Rozložení

- Na počítači (od 1 024 px) je postranní panel, do 1 279 px jen s ikonami, a širší obsah.
- Na telefonu je plovoucí spodní menu s pěti sekcemi (Domů, Objevovat, Komunita, Hra, Profil; administrátor má navíc Admin) a záložky uvnitř sekcí. Menu se nedotýká okrajů obrazovky a aktivní položku zvýrazňuje CSS přechod (bez knihovny animací).
- Těžší části se načítají až při potřebě (lazy loading): mapa, grafy administrace, okno přidání cesty s oslavami, ikony úspěchů a knihovna animací jen na úvodní stránce.

### Typografie, tvary a komponenty

- Systémové písmo (SF Pro na zařízeních Apple, Segoe UI Variable na Windows).
- Zaoblení 14 px (ovládací prvky), 22 px (karty), 28 px (velké plochy a dialogy).
- Společné prvky v `src/styles/design.scss`: hlavička stránky s velkým nadpisem, karta, tlačítka (jen třídy `.btn`), kulatá tlačítka s ikonou, štítky, segmentový přepínač, vyhledávací pole.
- Jednotné komponenty: stavy obsahu (`LoadingState`, `ErrorState` s opakováním, `EmptyState`), potvrzení nevratných akcí (`ConfirmPopover`) a modální okna (`Modal`: vrstva, Escape, fokus zůstává v okně a vrací se na tlačítko, které okno otevřelo, zámek posouvání).
- „Liquid glass“ (průsvitná plocha s rozmazaným pozadím) pro plovoucí spodní menu a prvky nad fotografiemi.
- Animace respektují systémové nastavení „omezit pohyb“.
