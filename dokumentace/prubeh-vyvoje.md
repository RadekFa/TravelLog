# Průběh vývoje – deník a předávka

Tento soubor slouží k tomu, aby šlo na práci kdykoli navázat: po pauze, na jiném počítači nebo s jiným účtem Claude. Obsahuje aktuální stav, co zbývá, co má pokrýt text práce a chronologický deník. Pokyny pro Clauda (konvence, příkazy, zásady) jsou v [CLAUDE.md](../CLAUDE.md) v kořeni repozitáře.

## Jak navázat po pauze

1. `git pull`, pak `git log --oneline -15` – co se stalo naposledy.
2. Přečti si sekce **Další kroky** a **Deník** níže (poslední záznamy).
3. Spusť MySQL, backend (`cd travel-log-backend && ./mvnw spring-boot:run`) a frontend (`cd travel-log && npm install && npm run dev`).
4. Ověř, že vše prochází: `./mvnw -o test` (bez `-o`, pokud chybí závislosti v lokálním Maven repozitáři) a `npx tsc -b && npx eslint src && npx vitest run`.
5. Pokud je po delší pauze potřeba aktualizovat závislosti, dělej to odděleně od nové práce a po každém kroku spusť kontroly.

## Aktuální stav (9. 12. 2026)

Funkčně je aplikace hotová a prošla závěrečnou kontrolou (9. 12. 2026, viz deník). Zbývá text práce a dokumentace, případně nasazení ukázky.

**Hotové moduly:**
- Účty: registrace, přihlášení (JWT), nastavení (jazyk cs/en/es/de, tmavý režim, viditelnost profilu, publikum aktivity), změna hesla, zrušení účtu, blokování uživatelů, historie přihlášení.
- Státy: katalog 196 států, detail státu s počasím, mapa světa s navštívenými státy, „Kam příště?“, seznam přání se splněnými sny.
- Cesty (jedna cesta = jeden stát): poznámka, fotky a videa (podepsané adresy souborů), deník po dnech s náladou a místy na mapě, rozpočet s převodem měn, balicí seznam, spolucestující (označení přátel), tisk a PDF deníku, plánované cesty s odpočtem.
- Trasy: plánování trasy přes více států, propojení s plánovanými cestami.
- Komunita: sledování jako Instagram (veřejný/soukromý účet, žádosti), přátelé = vzájemné sledování, aktivita (přátelé / vše), moje aktivita, reakce, komentáře s odpověďmi, lajky a @zmínkami, upozornění (zvoneček), nahlášení obsahu (cesty, komentáře i soukromé zprávy).
- Zprávy: konverzace 1:1 a skupiny, žádosti o zprávu, obrázky, sdílení cesty, odpověď s citací, reakce emoji, mazání, nahlášení cizí zprávy, nepřečtené, koncepty, WebSocket.
- Hra: úrovně a XP, úspěchy (se sdílením do aktivity), žebříček přátel, cestovní pas s razítky, zeměpisný kvíz, týdenní a měsíční výzvy, odměny za míle (denní odměna, kolo štěstí, denní úkoly, obchod), Rok v cestování.
- Administrace: přehled, uživatelé, log aktivit, přihlášení, fronta moderace nahlášeného obsahu.
- Rozhraní: rozložení pro počítač (postranní panel) a telefon (plovoucí spodní menu, pět sekcí se záložkami), filtrování a hledání v cestách, konverzacích a upozorněních, jednotné stavy načítání, chyb a prázdných seznamů.

**Testy:** backend 116 testů (služby + modelové scénáře MS-01 až MS-26 v `scenario/ModelScenariosTest.java` + demo režim v `scenario/DemoModeTest.java`), frontend 240 testů (Vitest), 6 UI scénářů v prohlížeči (Playwright, `e2e/scenarios.spec.ts`).

**Poslední migrace:** `V36__message_reports.sql`.

## Další kroky

Seřazeno podle priority. Hotové položky přesuň do deníku.

1. **Odstranění známých omezení** (hotovo 7. 12. 2026, ponecháno pro přehled):
   - [x] Videa: odstranit metadata s polohou (GPS) z MP4/MOV na serveru.
   - [x] Kvíz: server nesmí v datech otázky posílat správnou odpověď (dnes posílá ISO kód správného státu a vlajka se načítá z `/flags/{iso}.svg`).
   - [x] Denní a týdenní obnova (denní odměna, kolo štěstí, denní úkoly, výzvy) podle časového pásma uživatele, ne serveru.
2. **Část C kontroly aplikace** (hotovo 7. 12. 2026, viz deník).
3. **Rychlost** (hotovo 7. 12. 2026, viz deník): hlavní stránka po přihlášení stahuje o čtvrtinu méně JS. Zbylé větší části jsou nutné: React a router (~240 kB), český překlad (~95 kB), mapa (~100 kB, jen na stránkách s mapou), administrace s grafy (~380 kB, jen pro administrátora). Další úspora by vyžadovala načítat i výchozí překlad za běhu – nevyplatí se.
4. **Závěrečná kontrola** (hotovo 9. 12. 2026, viz deník).
5. **Text práce a dokumentace** – návrhy zapracované 9. 12. 2026 do `specifikace-pozadavku.md`, `testovani.md` a `zhodnoceni-a-dalsi-rozvoj.md` (uživatel je schválil). Příručky přepsané 9. 12. 2026 do markdownu se snímky (`dokumentace/prirucky/`). Zbývá `navrh-systemu.md` (datový model, API a návrhová rozhodnutí z podkladů, sekce 2–4), převod příruček a SRS/SDD do PDF a text práce. Nesoulad v sekci 6 podkladů (nahlašování soukromých zpráv) je vyřešený doplněním funkce.
6. **Zveřejnění do portfolia** – připraveno 7. 12. 2026, ale zatím se **nenasazuje** (uživatel to zatím nechce veřejně). Hotové: `Dockerfile`, `vercel.json`, demo režim s tlačítkem „Vyzkoušet demo“ a noční obnovou, první správce z proměnných a návod [nasazeni.md](nasazeni.md) (Vercel + Render + Aiven). Až se bude nasazovat: založit účty, projít návod. Otevřené: na Render free se nahrané fotky při uspání ztratí – případně doplnit úložiště S3 (Cloudflare R2, Backblaze B2) nebo zvolit server s trvalým diskem.

## Co musí pokrýt text práce a dokumentace

Dokumentace (`dokumentace/*.md` a PDF) zaostává za kódem přibližně od 2. 12. 2026. **Hotové podklady ke všem bodům níže jsou v [podklady-k-dokumentaci.md](podklady-k-dokumentaci.md)** (ověřené proti kódu 7. 12. 2026). Doplnit:

- **Migrace** V11–V36 (popis tabulek a důvodů; dřívější V1–V10 jsou popsané).
- **Modelové scénáře** MS-09 až MS-26 (MS-20 nahlášení, MS-21 spolucestující, MS-22 zmínky, MS-23 sledování, MS-24 a MS-25 zprávy, MS-26 nahlášení zprávy) a opravy MS-03 až MS-06.
- **Funkční požadavky** pro: sledování a soukromí, aktivitu a upozornění, odměny a míle, Rok v cestování, nahlášení a moderaci, tisk deníku, spolucestující, zprávy (včetně WebSocketu), nové rozložení a navigaci, filtrování a hledání.
- **Návrh:** model sledování (follows), zprávy (konverzace, členství, žádosti, reakce), podepsané adresy souborů, ukládání souborů na disk, překlady ve frontendu (zásada „v DB jen nutná data“).
- **Testování:** počty testů a co pokrývají, kontrola přístupnosti (axe) a snímky na 1366/390 px.
- **Známá omezení** (aktuální seznam v další sekci).

## Známá omezení

- Nahlášenou zprávu nebo komentář může autor smazat dřív, než je administrátor vyřídí – ten pak vidí „obsah už neexistuje“ a může autora jen zablokovat. Kopie obsahu se kvůli soukromí neukládá.
- WebM videa se neupravují (z prohlížeče ani z telefonů polohu běžně nenesou). Videa nahraná před 7. 12. 2026 zůstala beze změny.
- Kvíz: vlajku ze serveru lze porovnat bajt po bajtu se soubory vlajek aplikace a odpovědi u hlavních měst lze dohledat v překladech – to už ale odpovídá vyhledání odpovědi jinde (znalost, ne únik dat).
- Backend při sestavení bere vlajky z `../travel-log/public/flags` (pom.xml) – při nasazení v Dockeru musí být v kontextu sestavení celý repozitář, nejen složka backendu.
- Časové pásmo posílá prohlížeč, takže si ho uživatel může změnit. Den tím posune nejvýš o jeden a odměny jsou vázané na datum, takže nic navíc nezíská. Ostatní „dnes“ (zda cesta už začala, úspěchy, žebříček) se dál počítá podle data serveru – rozdíl je nejvýš pár hodin kolem půlnoci.
- Náčrt trasy v tisku deníku je schematický (bez mapových dlaždic).
- Obrázek nahraný přímo přes API (mimo aplikaci) přijde o informaci o otočení z EXIF, takže se může zobrazit otočený. Aplikace fotky před nahráním otáčí sama, jí se to netýká. Fotky nahrané před 7. 12. 2026 server dodatečně neupravoval (z aplikace ale metadata neměly).

## Deník

Novější záznamy přidávej **na konec**. Formát: datum, co se udělalo, důležitá rozhodnutí a proč, co zůstalo otevřené. Odkazuj na commity.

### Leden–květen 2026 – původní verze
První verze frontendu (seznam zemí, úvodní stránka) a backendu (Spring Boot, JWT, administrace). Repozitář původně `RadekFa/TravelLogNew`, později přejmenován na `RadekFa/TravelLog`.

### 26.–27. 11. 2026 – přestavba
Úklid repozitáře, přestavba databáze na Flyway migrace (v DB jen nutná data, texty do překladů), čeština, nový designový systém (odstíny tmavě modré a azurové), plovoucí lišta, domovská stránka, detail státu s počasím, blokace uživatelů, historie přihlášení, gamifikace a úspěchy.

### 28.–30. 11. 2026 – cesty a hra
Deník cesty po dnech, seznam přání, plánované cesty s odpočtem, trasy propojené s cestami, zeměpisný kvíz, týdenní a měsíční výzvy, nový přihlašovací formulář, sdílení aktivity (přátelé / všichni / jen já).

### 1.–2. 12. 2026 – komunita
Upozornění, sdílení úspěchů, Moje aktivita, odměny za míle, @zmínky, Rok v cestování, nahlášení obsahu a moderace, tisk a PDF deníku, spolucestující. Přechod na model sledování jako Instagram (V31, tabulka `friendships` nahrazena `follows`).

### 4. 12. 2026 – rozhraní pro počítač a zprávy
Postranní panel na počítači, aktivita s pravým sloupcem, backend soukromých zpráv (konverzace, skupiny, WebSocket). Rozhodnuto odložit zveřejnění do portfolia.

### 7. 12. 2026 – navigace, chat, kontrola aplikace
- Navigace s pěti sekcemi a záložkami, filtrování a hledání (cesty, konverzace, upozornění).
- Chat: odpověď s citací, reakce emoji, mazání zpráv, oddělovač nových zpráv, koncepty (`e49f3bc`, migrace V35, scénář MS-25).
- Kontrola aplikace A (`df0fadb`): chyby načítání se ukazují se „Zkusit znovu“ místo věčného načítání, jednotné komponenty stavů, tlačítka Zpět, drobné chyby.
- Kontrola aplikace B (`21bba7e`): šířky stránek, zarovnání hlaviček, detail státu na telefonu (sloupec utíkal mimo obrazovku), jednotné prázdné stavy, potvrzení před odebráním fotky / opuštěním cesty / smazáním výdaje, jednotný formát rozsahu dat, název „Travel Log“. Položky balicího seznamu se záměrně mažou bez potvrzení (snadno se přidají znovu).
- Odložena část C kontroly (jen vzhled, viz Další kroky).
- Založen tento deník a [CLAUDE.md](../CLAUDE.md); pomocný skript `travel-log/scripts/merge-locales.cjs` přesunut do repozitáře.

### 7. 12. 2026 – omezení 1/3: poloha ve videích
- Nová třída `storage/VideoMetadata`: po uložení MP4/MOV projde boxy souboru a metadata (`udta`, `meta` v kořeni, v `moov` i ve stopách `trak`, XMP v `uuid`) přejmenuje na `free` a přepíše nulami.
- Proč ne mazání: posunula by se data videa a rozbily odkazy v tabulkách stop. Přepsání zachová velikost i odkazy a nepotřebuje ffmpeg na serveru.
- Ověřeno testy (`VideoMetadataTest`) i na skutečných videích z ffmpeg (MOV s metadaty jako z iPhonu, MP4 s hlavičkou na konci i na začátku): poloha v souboru nezůstala, video se dekóduje bez chyb.

### 7. 12. 2026 – omezení 2/3: den podle časového pásma uživatele
- Prohlížeč posílá své pásmo v hlavičce `X-Time-Zone` (`utils/date.ts` → `timeZoneHeader`) u odměn a výzev. Backend z ní vytvoří `service/UserTime` (dnešní datum uživatele a převod jeho půlnoci do času serveru, protože `createdAt` se ukládá v čase serveru).
- Platí pro denní odměnu, kolo štěstí, denní úkoly a bonus, týdenní a měsíční výzvy. Neplatné pásmo nebo posun mimo −12 až +14 h = pásmo serveru. Hlavička je povolená v CORS (`SecurityConfig`).
- Proč hlavička a ne uložené pásmo v nastavení: cestovateli se den přepne podle místa, kde právě je, a není potřeba migrace.
- Ověřeno: `UserTimeTest` a naživo – pro `Pacific/Kiritimati` (už další den) server vrátil jiné denní úkoly než pro `Europe/Prague`.

### 7. 12. 2026 – omezení 3/3: kvíz neprozradí odpověď
- Otázka pro hráče už neobsahuje kód správného státu. U vlajky chybí stát úplně a obrázek vydává server na `GET /api/quiz/rounds/{id}/flags/{index}` bez textových metadat (některé vlajky měly `<title>Flag of …</title>`). U „Jaké je hlavní město…?“ jsou možnosti hotové názvy měst ze serveru a u „Čí je to hlavní město?“ je hotový název města v otázce.
- Odpovídá se pořadím možnosti (`option` 0–3). Server vrátí pořadí správné možnosti a stát, na který se ptal (pro přehled chyb na konci).
- Server proto zná názvy hlavních měst: `travel-log-backend/src/main/resources/quiz/capitals_{cs,en,es,de}.properties`, generované z překladů příkazem `node scripts/export-quiz-capitals.cjs` (ze složky `travel-log`). Shodu hlídá test `src/tests/quizCapitals.test.ts`. Vlajky se při sestavení kopírují z frontendu (`pom.xml`, `quiz-flags/`), zdroj zůstává jeden.
- Proč takhle: dokud aplikace dostává kód otázky i kódy možností ze stejné tabulky, je odpověď jen porovnání kódů. Stačí, aby jedna strana přišla jako hotový text nebo obrázek.
- Ověřeno: `QuizServiceTest` (otázka nikdy neobsahuje odpověď, vlajky bez názvu), upravený scénář MS-14 (správné odpovědi čte test z uloženého kola v DB) a živé kolo v prohlížeči (režim Mix i Vlajky, vlajky se načtou, vyhodnocení zvýrazní správnou možnost).
- Testy: backend 109, frontend 229.

### 7. 12. 2026 – metadata fotek i na serveru
- Nová třída `storage/ImageMetadata`: po uložení každého obrázku (fotky cest, profilové fotky, obrázky ve zprávách) vystřihne bloky s metadaty – JPEG: EXIF, XMP, IPTC, komentáře a data za koncem obrázku (přidané náhledy, „pohyblivé fotky“); PNG: `eXIf`, `tEXt`, `zTXt`, `iTXt`, `tIME`; WebP: `EXIF`, `XMP ` a jejich příznaky ve `VP8X`. Barevný profil ICC zůstává.
- Proč: prohlížeč metadata odstraňuje už teď (canvas), ale obrázek nahraný přímo přes API by je nesl dál. Teď je soukromí polohy ošetřené na serveru pro fotky i videa.
- Ověřeno: `ImageMetadataTest` (skutečné JPEG/PNG z ImageIO s vloženou polohou) a na souborech z ffmpeg (běžný i progresivní JPEG, PNG, WebP ztrátový i bezeztrátový) – pixely beze změny, poloha v souboru nezůstala. Backend 114 testů.

### 7. 12. 2026 – rychlost načítání
- Měřeno na produkčním sestavení: kolik JS se stáhne pro hlavní stránku po přihlášení (vstupní balík + AppShell + MainPage se všemi statickými importy). Před: 680 kB (gzip 237 kB), po: 520 kB (gzip 185 kB).
- Navigace (postranní panel i spodní menu) už nepoužívá framer-motion. Zvýraznění aktivní položky je jeden prvek posouvaný CSS přechodem, polohu měří hook `utils/useSlidingPill.ts` z odkazu s `aria-current="page"`. Knihovna animací (~116 kB) se teď načítá jen na úvodní stránce, v přihlašovacím formuláři a v „Kam příště?“. Respektuje omezení pohybu.
- Ikony úspěchů (~21 kB) už nejsou v hlavním balíčku: oznámení o odemčení (`AchievementToastContext`) si ikonu načte samo při prvním zobrazení. Volající posílají jen `code` a `title` (ubylo 11 kopií stejného kódu).
- Okno přidání cesty (s knihovnou oslav canvas-confetti) se na hlavní stránce načte až po otevření, stejně jako už bylo v AppShell.
- Mapa, grafy administrace i formulář přihlášení už byly líně načítané dřív.
- Ověřeno: všechny kontroly frontendu (229 testů) a v prohlížeči na 1366 i 390 px – zvýraznění po přechodech sedí přesně na aktivní položce, na stránce nastavení se skryje.

### 7. 12. 2026 – kontrola aplikace C (jednotný vzhled)
- Modální okna (`0b675a9`): všech šest oken (přidání cesty, zápis do deníku, sdílení úspěchu, nahlášení, dialogy chatu, profilová fotka) používá společný rámeček `components/Modal.tsx`. Stejná vrstva pod oknem, zavření Escapem a klikem vedle, zámek posouvání stránky, fokus zůstává v okně a po zavření se vrátí na tlačítko, které okno otevřelo. Escape zavře jen nejvyšší okno. Styly malých oken přesunuty z `Achievements.scss` do `Modal.scss` (třídy `dialog-*` místo `share-dialog-*`). Okna profilové fotky dřív neměla roli dialogu ani Escape. Test `modal.test.tsx`.
- Tlačítka: vlastní třídy `admin-btn` (administrace) a `friend-action` (sledování) nahrazeny společnými `.btn`. Přibyla varianta `btn-outline` (obrys bez výplně) pro vedlejší akce v seznamech.
- Hlavička cizího profilu stejně jako vlastního: velké jméno, pod ním @přezdívka, stejná velikost fotky a písma, na telefonu vše na střed.
- Překlady: 28 kopií obecných textů (ano, ne, zrušit, smazat, uložit, zpět, zavřít, odebrat) v různých sekcích sloučeno do `common.*`. Slučovaly se jen klíče se stejným textem ve všech čtyřech jazycích (např. `detail_page.back` má ve španělštině „Volver“, ne „Atrás“, takže zůstal).
- Drobnost: v moderaci se tečka mezi autorem a státem zalamovala na nový řádek.
- Ověřeno: frontend 233 testů, kontrola, že všechny použité klíče překladů existují (1358), a snímky oken, profilů a administrace na 1366/768/390 px ve světlém i tmavém režimu.

### 7. 12. 2026 – podklady k dokumentaci
- Nový soubor [podklady-k-dokumentaci.md](podklady-k-dokumentaci.md): nové funkční požadavky FR-20 až FR-39 a úpravy FR-04, 08–14, 17, NFR-01, 04, 05; omezení systému; migrace V11–V35 (přehled, nové a změněné tabulky, rozhodnutí); nové endpointy a WebSocket; návrhová rozhodnutí; scénáře MS-09 až MS-25 a opravy MS-03 až MS-06; počty testů. Fakta ověřena proti kódu.
- Zjištěno: velké shrnutí roku se sdílením bylo odebráno (V32), zůstala karta „Rok na cestách“ na profilu. Popis testu MS-04 tvrdil opak toho, co test ověřuje (opraveno).
- Otevřené: nahlášení soukromých zpráv v aplikaci není, ačkoli to zásady zmiňovaly – rozhodnout (sekce 6 podkladů).

### 7. 12. 2026 – nahlášení soukromých zpráv
- Účastník konverzace může cizí zprávu nahlásit tlačítkem s vlajkou u zprávy (vedle reakce a odpovědi; na telefonu po klepnutí na zprávu). Nahlásit jde i zprávu v nepřijaté žádosti o zprávu – nevyžádané zprávy od cizích jsou nejčastější spam. Vlastní ani smazanou zprávu nahlásit nejde, nečlen konverzace dostane 404.
- Administrátor ve frontě nahlášeného obsahu vidí jen nahlášenou zprávu (text a obrázky) s poznámkou, že zbytek konverzace je soukromý. Odebrání zprávu smaže u všech účastníků stejně jako smazání odesílatelem (přes WebSocket), autor dostane upozornění „Moderátor po nahlášení odstranil tvou zprávu“ (bez jména, cesty i textu, vede na Zprávy). Do záznamu akcí jde jen autor, ne text zprávy.
- Migrace V36: `content_reports.trip_id` smí být prázdné (zpráva nepatří k cestě) a `CHECK` typu cíle zná `MESSAGE`. Nová akce `DELETE_MESSAGE` v záznamu akcí a typ upozornění `MODERATION_MESSAGE`.
- Při tom doplněny chybějící překlady názvů akcí „Smazání komentáře“ a „Vyřízení nahlášení“ v záznamu akcí (zobrazoval se klíč).
- Ověřeno: nový scénář MS-26, backend 115 testů, frontend 236 testů (dialog, fronta, upozornění, tlačítko v chatu i v žádosti o zprávu), v prohlížeči na 1366 i 390 px ve světlém i tmavém režimu (nahlášení přes UI, karta ve frontě, vyřízení).

### 7. 12. 2026 – příprava veřejné ukázky (zatím bez nasazení)
- Uživatel zatím nechce aplikaci veřejně nasazovat, ale chce mít připravenou ukázku s demo účtem a noční obnovou. Vše je ve výchozím stavu vypnuté, vývoj ani testy se nemění.
- `Dockerfile` a `.dockerignore` v kořeni: sestavení v obrazu Maven, běh na JRE 17 pod neprivilegovaným uživatelem, profil `prod`, omezení paměti. Sestavuje se z kořene, protože backend bere vlajky kvízu z `travel-log/public/flags`.
- Demo režim (`DEMO_ENABLED=true`, `service/DemoService`): při startu a každou noc ve 4:00 se demo účet (`emma2`) smaže i se vším, co v ukázce vznikl, a ukázková data se nahrají znovu (v jedné transakci). Otisky hesel ukázkových uživatelů se nahradí nepoužitelnou hodnotou a administrátor z ukázkových dat se smaže, takže se heslem z vývoje na veřejnou ukázku přihlásit nejde.
- `POST /api/users/demo`: přihlášení bez hesla tlačítkem „Vyzkoušet demo“ (frontend s `VITE_DEMO=true`). Účet převezme jazyk zvolený na úvodní stránce. Demo účtu nejde změnit heslo ani ho smazat (403), v nastavení je místo toho vysvětlení (`Account.demo`).
- `service/AdminBootstrap`: první správce nové instance z `ADMIN_EMAIL` a `ADMIN_PASSWORD`, jen když účet ještě neexistuje.
- Konfigurace: port z `PORT`, v produkci logy jen na standardní výstup a menší počet spojení do DB (`DB_POOL_SIZE`). Frontend: `vercel.json` (přesměrování na `index.html`), `.env.example`, `.env` se ignoruje.
- Návod [nasazeni.md](nasazeni.md): Vercel + Render + Aiven, proměnné prostředí, postup a omezení bezplatného provozu (uspání, mazání disku na Renderu, jedna instance kvůli WebSocketu).
- Ověřeno: `DemoModeTest` (vlastní databáze `travel_log_demo_test`), obraz sestavený v Dockeru a spuštěný s limitem 512 MB (zabírá ~380 MB, start ~15–20 s) proti čisté databázi: 36 migrací, ukázková data, správce z proměnných. Tlačítko demo prokliknuté na 1366 i 390 px (mapa, komunita, nastavení s vysvětlením, čeština zůstane). Backend 116 testů, frontend 240.

### 9. 12. 2026 – závěrečná kontrola
- UI scénáře (Playwright): UI-02 a UI-06 padaly na zastaralých selektorech – mapa státu má od přestavby tlačítka přiblížení (vlastní ikony SVG) a „Kam příště“ je záložka sekce Objevovat, ne položka hlavního menu. Testy upravené, aplikace byla v pořádku. Všech 6 scénářů prochází (počítač i telefon).
- Přístupnost (axe, WCAG 2.1 A/AA): 0 porušení na 18 obrazovkách (15 hlavních stránek uživatele, úvodní stránka, administrace) na 1366 i 390 px a ve světlém i tmavém režimu.
- Snímky 12 hlavních obrazovek na 1366 a 390 px ve světlém i tmavém režimu: bez vodorovného přetečení a bez chyb v konzoli.
- Závislosti frontendu: `npm audit` hlásil 8 zranitelností (react-router, lodash, d3-color, source-map-js…), opraveno `npm audit fix` v rámci kompatibilních verzí (react-router 7.18.7, Vite 7.3.8), nyní 0. Novější Vite blokuje import souborů mimo projekt, proto `vite.config.ts` povoluje jedinou složku `travel-log-backend/src/main/resources/quiz` (test shody hlavních měst kvízu).
- Ověřeno: frontend 240 testů, `tsc`, ESLint (včetně `e2e/`), sestavení, 6 UI scénářů; backend beze změny (116 testů z posledního kroku).

### 9. 12. 2026 – návrhy do dokumentace
- Z [podklady-k-dokumentaci.md](podklady-k-dokumentaci.md) zapracováno do tří dokumentů (po kontrole uživatelem zacommitováno):
  - `specifikace-pozadavku.md`: FR-20 až FR-39, upravené FR-04, 08–14, 17 a 19, NFR-01 až 07, aktéři a 12 omezení systému.
  - `testovani.md`: strategie s počty (116 backend, 240 frontend, 6 UI, axe), scénáře MS-01 až MS-26, UI-01 až UI-06 podle současné navigace, výsledky z 9. 12. 2026, nové nálezy (kvíz, stavy načítání, mřížka na telefonu, modální okna, překlady, `npm audit`) a omezení testování.
  - `zhodnoceni-a-dalsi-rozvoj.md`: splnění zadání s odkazy na nové požadavky (33 tabulek, 54 úspěchů), aktualizované silné a slabé stránky a další rozvoj (hotové body jako stránkování aktivity, upozornění, komentáře a výzvy vyřazeny).
- `navrh-systemu.md` a `README.md` záměrně beze změny – upravuje je uživatel.

### 9. 12. 2026 – podklady k příručkám
- PDF příručky (`UzivatelskaPrirucka.pdf`, `AdministratorskaPrirucka.pdf`) popisovaly první verzi aplikace. Nové znění v markdownu se stejnou strukturou: [prirucky/uzivatelska-prirucka.md](prirucky/uzivatelska-prirucka.md) (13 kapitol: účet, rozložení, mapa, cesty s fotkami, deníkem, rozpočtem a balením, objevování, komunita, zprávy, hra, nastavení, soukromí, FAQ) a [prirucky/administratorska-prirucka.md](prirucky/administratorska-prirucka.md) (přístup, první správce z proměnných místo výchozího hesla, přehled, fronta nahlášení, uživatelé, přihlášení, moderace, záznam akcí, soukromí, FAQ). Popisky tlačítek a sekcí ověřené proti překladům a kódu.
- 43 snímků (`prirucky/snimky/`, JPEG, 4,3 MB): 31 počítač, 5 telefon, 7 administrace. Pořízené z čistého prostředí v demo režimu (databáze `travel_log_manual2`, backend 8082, frontend 5175) s ukázkovým obsahem přidaným přes API: cesta do Japonska s fotkami, deníkem a rozpočtem, plánovaná cesta na Island s balicím seznamem, trasa Skandinávie 2027, cestovatelka Lucie Nováková s komentáři a konverzací, jedno nahlášení. Skripty v pracovní složce Clauda (`manual-seed.cjs`, `manual-social.cjs`, `manual-shots.cjs`).
- Zjištěno: ukázková data (`db/demo/R__demo_data.sql`) obsahují účty „Test Test“ (`test@test.com`) a „Example“ (`example@exaple.cz`), které by se objevily i ve veřejné ukázce. Pro snímky smazány jen v jednorázové databázi, na přání uživatele pak ze seedu odstraněny (viz další záznam).

### 9. 12. 2026 – testovací účty pryč z ukázkových dat
- Z `db/demo/R__demo_data.sql` odstraněny účty „Test Test“ (id 31) a „Example“ (id 39) i vše, co jim patřilo: nastavení, 5 cest, sledování, 3 trasy, 8 zápisků deníku a seznam přání. Emma (demo účet) má dál přátele hans3 a elena8 a žádost od fabio10.
- Seed je opakovatelná migrace s `INSERT IGNORE`: na nových databázích a ve veřejné ukázce účty nevzniknou, ve stávajících vývojových databázích (`travel_log_db`, `travel_log_feed_check`) zůstanou – Flyway seed po změně jen znovu spustí, nic nemaže.
- Ověřeno: backend 116 testů (včetně `DemoModeTest`, který seed nahrává).

### 9. 12. 2026 – příručky v PDF
- `UzivatelskaPrirucka.pdf` (32 stran) a `AdministratorskaPrirucka.pdf` (9 stran) nahrazeny novým zněním z `prirucky/*.md` se snímky obrazovky. Původní PDF k první verzi aplikace zůstávají v historii gitu.
- Vzhled navazuje na původní PDF: titulek „TRAVEL LOG“ a název příručky, úvod, obsah s čísly stran, číslované kapitoly velkými písmeny, A4, zápatí s názvem a číslem strany. Snímky s popiskem se nedělí mezi stránky.
- Převod: markdown → HTML (`marked`) → PDF tiskem v Edge (Playwright), čísla stran do obsahu se dohledají v druhém průchodu přes `pdftotext`. Skript `guide-pdf.cjs` je v pracovní složce Clauda, po úpravě markdownu jde PDF vytvořit znovu.

### 9. 12. 2026 – demo účet Emma: deník, trasy a seznam přání
- `db/demo/R__demo_data.sql` doplněn o obsah demo účtu `emma2` (id od 9101, aby se nestřetla se zbytky starých testovacích dat ve vývojových databázích):
  - deník: Řecko 2024 popsané den po dni (8 zápisků, splňuje úspěch za kompletní deník), Dánsko 2025 jen 4 z 8 dní; celkem 9 různých měst na mapě deníku,
  - trasy: Skandinávie 2027 (stejná jako na snímku v příručce), Pobaltí vlakem (budoucí), Jižní Amerika (bez dat) a Alpy v létě 2026 (proběhlá, nedokončená – lze vyzkoušet převod trasy na cesty),
  - seznam přání: 6 států, Řecko a Dánsko přidané před cestou = splněné sny.
- Úspěchy za deník a seznam přání se dopočítají při zobrazení úspěchů (seed sám vkládá jen úspěchy za státy).
- Ověřeno: backend 116 testů; demo instance nad čistou databází – trasy se zastávkami, splněné sny, počty zápisků a nové úspěchy (`day_by_day`, `dream_come_true`, `dreamer`, `city_hopper`…) odpovídají.

### 9. 12. 2026 – návrh systému podle podkladů
- `navrh-systemu.md` doplněn ze sekcí 2–4 [podklady-k-dokumentaci.md](podklady-k-dokumentaci.md) a po kontrole uživatelem zacommitován:
  - architektura s WebSocketem, externími službami (Open-Meteo, ExchangeRate-API), úložištěm videí a obrázků ve zprávách a demo režimem; nová rozhodnutí o návrhu (upozornění, sledování, den podle uživatele, kvíz),
  - datový model `V1`–`V36` (33 tabulek ve skupinách), přehled migrací V11–V36, odstraněné tabulky a rozhodnutí v datovém modelu,
  - REST API se všemi novými moduly, zabezpečení (blokování, metadata, podepsané odkazy 60 min, WebSocket, nahlášené zprávy), nová kapitola Zprávy.
- Podle kódu opraveno i to, co podklady nepokrývaly: 54 úspěchů a 24 typů vyhodnocení, vzorec bodů s deníkem, sny a výzvami, výzvy a míle, chybová barva `#c2292e`, rozložení (postranní panel / spodní menu). Verze Javy zůstává 17 (`pom.xml`, `Dockerfile`).

### 9. 12. 2026 – upozornění VS Code u kopírování vlajek
- VS Code (integrace Mavenu m2e) hlásil u `pom.xml` „Access … travel-log/public/flags directory outside of project base directory“. Maven v terminálu nic nehlásil.
- Kopírování vlajek pro kvíz přesunuto z `<resources>` do samostatného kroku `maven-resources-plugin` (`copy-resources`, id `quiz-flags`) označeného `<?m2e ignore?>`. Maven v terminálu, testy i Docker ho provedou vždy, VS Code ho při průběžném sestavení přeskočí. Při spuštění backendu přímo z VS Code po úplném vyčištění `target/` by vlajky kvízu chyběly, dokud neproběhne `./mvnw` (běžné spuštění přes `./mvnw spring-boot:run` nebo jar to nemá).
- Ověřeno: 255 vlajek v `target/classes/quiz-flags` i v jaru, backend 116 testů, panel Problémy prázdný.

### 9. 12. 2026 – návrh systému v PDF
- Nový soubor `dokumentace/NavrhSystemu.pdf` (15 stran) z `navrh-systemu.md`, stejným skriptem a vzhledem jako příručky: titulek, úvod, obsah s kapitolami i podkapitolami a čísly stran, zápatí s číslem strany. Dlouhé tabulky (datový model, migrace, API) se dělí mezi stránky po řádcích, identifikátory se zalamují jen za `_` a `/`.
- Původní `Travel Log - SDD.pdf` zůstává beze změny – návrh systému je jeho aktualizace a odkazuje na něj.

### 9. 12. 2026 – SRS v PDF a nový produktový list
- Uživatel poslal zadání loňského ročníkového projektu; bakalářka bude mít nejspíš podobné povinné součásti: SRS, SDD, zdrojové kódy na GitHubu, uživatelská a administrátorská příručka, produktový list A4 a prezentace.
- `dokumentace/SpecifikacePozadavku.pdf` (8 stran) ze `specifikace-pozadavku.md` stejným skriptem jako návrh systému a příručky. ID požadavků (FR-07…) se v tabulce nezalamují.
- `dokumentace/ProduktovyList.pdf`: nový produktový list na jednu stranu A4 ve stylu původního `productSheet.png` (tmavá hlavička, Problém / Řešení, klíčové funkce, cílová skupina, technologie, zápatí s kontakty). Navíc náhled aplikace na počítači a telefonu (snímky z příruček), pruh s čísly (196 států, 54 úspěchů, 4 jazyky, 2 režimy, bez placených API) a funkce, které v původním listu chyběly (deník, plánování, komunita, zprávy, hra, soukromí). Kontakty zůstávají ukázkové jako v původním listu. Původní `productSheet.png` beze změny.
- Zdroj produktového listu (HTML) a skript jsou v pracovní složce Clauda (`product-sheet.html`, `product-sheet.cjs`).
