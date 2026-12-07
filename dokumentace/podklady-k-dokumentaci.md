# Podklady k dokumentaci (stav 7. 12. 2026)

Pracovní podklad pro doplnění textu práce. Pokrývá, co se v aplikaci změnilo od poslední verze dokumentace (cca 2. 12. 2026): funkční požadavky, datový model (migrace V11–V36), REST API, návrhová rozhodnutí a modelové scénáře MS-09 až MS-26. Fakta jsou ověřená proti kódu, tam kde ne, je uvedeno „(ověřit)“.

Kam co patří:

| Sekce podkladu | Cílový dokument |
|---|---|
| 1. Funkční a nefunkční požadavky, omezení | `specifikace-pozadavku.md` / SRS |
| 2. Datový model, 3. REST API, 4. Návrhová rozhodnutí | `navrh-systemu.md` / SDD |
| 5. Testování | `testovani.md` |
| 6. Nesoulady k rozhodnutí | vyřešit před psaním |

---

## 1. Požadavky

### 1.1 Nové funkční požadavky (FR-20 až FR-39)

| ID | Požadavek | Upřesnění |
|---|---|---|
| FR-20 | Deník cesty | Zápisky po dnech v termínu cesty (víc zápisků na den): nadpis (max. 120 znaků) nebo text (max. 5 000 znaků), aspoň jedno z nich je povinné, dále nepovinná nálada (pět úrovní) a místo (max. 120 znaků). Místo jde vybrat z nabídky měst daného státu (Open-Meteo Geocoding, od 2 znaků, nejvýš 6 návrhů, uloží se i souřadnice) nebo napsat ručně bez souřadnic. K zápisku jde připojit fotky téže cesty. Po smazání zápisku fotky zůstanou v galerii. Místa se ukážou na mapě v pořadí dnů a kruh ukazuje podíl popsaných dní. Ostatní vidí deník jen ke čtení, podle soukromí autora. U plánované cesty se deník otevře v den příjezdu. |
| FR-21 | Seznam přání | Přidání a odebrání státu (z detailu státu, ze seznamu států a z „Kam příště?“). Stejný stát se nepřidá dvakrát. Sen je splněný, když k danému státu začne cesta s příjezdem v den přidání nebo později. U snu se ukáže datum splnění. Seznam vidí jen vlastník. Za splněný sen je 50 bodů a ve hře jsou úspěchy za 5 přání a za 1 a 5 splněných snů. |
| FR-22 | Reakce a komentáře | Reagovat smí každý, komu soukromí autora dovolí cestu vidět. Vlastní cestu ani vlastní komentář nejde lajkovat, autor cestu jen komentuje. Komentář má max. 500 znaků. Odpovědi mají jednu úroveň: odpověď na odpověď se zařadí pod stejný komentář s „@jméno“. Upravit smí jen autor (komentář pak nese značku „upraveno“), smazat autor, vlastník cesty nebo administrátor. Se smazaným komentářem zmizí i odpovědi. Komentář může obsahovat nejvýš 10 zmínek „@jméno“ (ne sebe ani zablokované účty). Kdo cestu vidět nesmí, dostane upozornění bez textu a uvidí zamčenou cestu. Reakce zablokovaných se nezobrazují. Jménem se ukáže posledních 8 lajkujících. |
| FR-23 | Rozpočet cesty | Plánovaný rozpočet (částka a měna ISO 4217) a výdaje v šesti kategoriích (doprava, ubytování, jídlo, aktivity, nákupy, ostatní). Částka 0,01–99 999 999,99 v libovolné měně, poznámka max. 120 znaků. Výdaje se přepočítají na měnu rozpočtu kurzy ExchangeRate-API (bez klíče, uložené v prohlížeči na 6 h). Upozornění ukáže čerpání od 85 % a překročení nad 100 %. Rozpočet a výdaje vidí jen vlastník. Výdaj se maže až po potvrzení. |
| FR-24 | Balicí seznam | Aplikace navrhne položky podle délky cesty (oblečení podle počtu dní, nejvýš 7 kusů), podle dopravy, cesty na jiný kontinent a podle počasí: předpověď, je-li příjezd do 6 dní, jinak odhad podle ročního období. Položky jsou v šesti skupinách. Položka ze šablony se nepřidá dvakrát. Vlastní položka má max. 80 znaků. Seznam má nejvýš 120 položek, jedním požadavkem jde přidat nejvýš 60. Položky se odškrtávají a mažou bez potvrzení. Seznam vidí jen vlastník. Úspěch *Připraven na cestu* dostane, kdo má celý seznam sbalený a aspoň 5 položek. |
| FR-25 | Zeměpisný kvíz | Režimy Vlajky, Hlavní města (dva typy otázek) a Mix. Kolo má 10 otázek, každá 4 možnosti (špatné odpovědi přednostně ze stejného kontinentu) a 15 s na odpověď (server toleruje 5 s navíc). Kolo vyprší po 30 minutách a nové kolo zahodí nedohrané. Otázky vybírá a skóre počítá server. Otázka správnou odpověď neprozradí: vlajku vydá server jako obrázek, názvy hlavních měst pošle jako text a hráč odpovídá pořadím možnosti. Statistika: počet kol, kola bez chyby, správné odpovědi a nejlepší výsledek v %. |
| FR-26 | Výzvy týdne a měsíce | Každý týden (pondělí až neděle) platí 3 výzvy z osmi. Jsou stejné pro všechny a střídají se podle čísla týdne. K nim 2 měsíční výzvy (zapsat cestu, nový stát). Pokrok se počítá z dat vzniklých v daném období. Splněná výzva dává 50 bodů. Aplikace ukazuje sérii týdnů s aspoň jednou splněnou výzvou. Úspěchy jsou za 5 a 25 splněných výzev. „Dnes“ a začátek týdne se počítají v časovém pásmu uživatele (hlavička `X-Time-Zone`). |
| FR-27 | Sdílení aktivity (publikum) | Nové cesty a sdílené úspěchy se v Aktivitě ukazují podle nastavení: „jen já“, „sledující“ (výchozí) nebo „všichni“. „Všichni“ platí jen s veřejným profilem, se soukromím „jen já“ aktivitu nevidí nikdo. Aktivita má dva rozsahy: lidé, které sleduji, a „Vše“ (k tomu cestovatelé sdílející se všemi). Stránka má 20 příspěvků a u každého náhled 3 lajkujících a 2 komentářů. „Moje aktivita“ ukazuje vlastní příspěvky a komu se skutečně zobrazují. |
| FR-28 | Blokování uživatelů | Zablokovat jde kohokoli kromě sebe. Blokace zruší sledování v obou směrech i označení spolucestujících. Zablokovaní navzájem nevidí profil, cesty ani reakce, nemohou se sledovat, označit (@) ani si psát (konverzace zůstane jen ke čtení). Kdo mě zablokoval, se mi nezobrazí ani ve vyhledávání. Seznam zablokovaných je v nastavení, odblokováním se sledování neobnoví. |
| FR-29 | Upozornění | Zvoneček ukazuje lajky a komentáře u mých cest, odpovědi na moje komentáře, lajky mých komentářů, zmínky (@), žádosti o sledování, nové sledující, schválené žádosti, označení spolucestujícím a zásahy moderátora (bez jména administrátora). Upozornění se skládají z existujících dat, v DB je jen čas posledního otevření (od něj se počítají nepřečtená). Zobrazí se posledních 40 upozornění, rozdělených na Nové a Dříve, s filtrem Vše / Lidé / Reakce. Obnovují se každých 60 s. Události zablokovaných účtů se nezobrazují. |
| FR-30 | Sdílení úspěchů | Získaný úspěch jde sdílet do Aktivity s nepovinným popiskem (max. 280 znaků). Popisek jde upravit a sdílení zrušit. Sdílet nejde úspěch, který uživatel nemá. Kdo příspěvek uvidí, určuje nastavení publika (FR-27). |
| FR-31 | Odměny za míle | Míle jsou samostatná měna a body (XP) nemění. Denní odměna se vyzvedá jednou denně v sedmidenním cyklu 10–15–20–25–30–40–60 mil a vynechaný den sérii vynuluje. Kolo štěstí: jedno točení denně zdarma, výhra 0–100 mil, výsledek losuje server podle vah. 3 denní úkoly (z šesti, stejné pro všechny) po 20 mílích a bonus 30 mil za všechny tři. V obchodě jsou ukázkové kupony za 250–1 500 mil, platné 90 dní, a extra točení za 60 mil. Den se počítá podle časového pásma uživatele. |
| FR-32 | Rok na cestách | Na profilu je souhrn vybraného roku: počet cest, nové státy (dříve nenavštívené) s vlajkami, dny na cestách a nejdelší cesta. Na výběr je nejvýš 6 posledních let. Výchozí je nejnovější rok, ve kterém nějaká cesta začala. Počítají se jen cesty, které už začaly. Souhrn se počítá ve frontendu, nic se neukládá. (Dřívější velké shrnutí roku ve stylu příběhu se sdílením do Aktivity bylo odebráno, viz migrace V27 a V32.) |
| FR-33 | Nahlášení obsahu a moderace | Nahlásit jde cizí cestu (popisek a fotky), komentář nebo soukromou zprávu, a jen takové, které uživatel vidí. Důvody: spam, urážlivé, nevhodné, soukromí, jiné. Doplňující text má max. 500 znaků. Opakované nahlášení stejného obsahu stejným uživatelem se nezapočítá. Zprávu nahlásí jen účastník konverzace, i příjemce nepřijaté žádosti o zprávu (typický spam); vlastní ani smazanou zprávu nahlásit nejde. Vyřízení probíhá ve frontě administrace (FR-17). |
| FR-34 | Spolucestující | Autor označí u cesty nejvýš 10 přátel (vzájemné sledování), ne sebe ani zablokované účty. Označený dostane upozornění, cestu vidí na svém profilu (posledních 50) a může se z ní sám odebrat. Do jeho statistik ani úspěchů se cesta nepočítá. |
| FR-35 | Soukromé zprávy | Přátelé si píšou rovnou, ostatním přijde žádost o zprávu. Příjemce ji přijme, nebo odmítne a konverzace pak zanikne. Kromě rozhovorů 1:1 jsou i skupiny: zakladatel a 2–20 přátel, název max. 60 znaků, přidat jde jen vlastní přátele, poslední odchozí skupinu zruší. Zpráva má max. 2 000 znaků a nejvýš 10 obrázků (JPEG/PNG/WebP, max. 10 MB). Jde sdílet cestu (náhled podle oprávnění příjemce). Odpověď cituje prvních 140 znaků. Na zprávu jde dát jednu ze 6 reakcí emoji (nová nahradí předchozí). Smazat jde vlastní zprávu, u všech pak zůstane „Zpráva byla smazána“. Dále: „píše…“, „Přečteno“, počet nepřečtených, koncepty v prohlížeči a starší zprávy po 40. Zprávy se doručují přes WebSocket (STOMP). Administrátor soukromé zprávy nečte; vidí jen zprávu, kterou mu účastník nahlásil (FR-33), bez zbytku konverzace. |
| FR-36 | Tisk a PDF deníku | Deník jde vytisknout nebo uložit do PDF tiskem prohlížeče ve dvou rozvrženích. Jedna A4: titulní fotka, „palubní lístek“, náčrt trasy, nejvýš 10 dní se zkrácenými texty (150 znaků) a 4 polaroidy. Celý deník: všechny dny, u zápisku nejvýš 3 fotky, na konci koláž až 12 fotek. Fotky k tisku jde vybrat, videa se netisknou (uvede se jen jejich počet). Tisknout jde vlastní i cizí viditelnou cestu. |
| FR-37 | Plánované cesty s odpočtem | Cesta s příjezdem v budoucnu je plánovaná. Vznikne zápisem cesty nebo převodem trasy. Na hlavní stránce a v detailu cesty běží odpočet dnů, hodin a minut do dne příjezdu (obnova každou minutu). Předpověď počasí se ukáže 7 dní před příjezdem. Balicí seznam a rozpočet jde vést předem. Do navštívených států, statistik, bodů, úspěchů, pasu a Roku na cestách se plánovaná cesta počítá až od příjezdu. |
| FR-38 | Cestovní pas | Každý navštívený stát má jedno razítko s datem první návštěvy a počtem návštěv. Tvar, barva i natočení razítka se odvozují z ISO kódu, takže vypadá pokaždé stejně. Na stránce pasu je 8 razítek. Za razítky jsou „vybledlá“ místa pro státy ze seznamu přání. Pas jde stáhnout jako obrázek PNG. Počítají se jen cesty, které už začaly. |
| FR-39 | Filtrování a hledání | Hledání nerozlišuje diakritiku ani velikost písmen. Cesty: text (stát, hlavní město, poznámka, trasa, místa a nadpisy v deníku), rok, kontinent a řazení (nejnovější, nejstarší, nejdelší, nejvíc fotek). Konverzace: název, členové, poslední zpráva a filtr nepřečtených. Upozornění: Vše / Lidé / Reakce. Úspěchy: Vše / Získané / Zbývající. Cestovatelé: od 2 znaků, nejvýš 20 výsledků. |

### 1.2 Úpravy stávajících požadavků (nový text celého řádku)

| ID | Požadavek | Upřesnění |
|---|---|---|
| FR-04 | Fotky a videa z cest | Fotky JPEG, PNG a WebP (max. 10 MB) a videa MP4, MOV a WebM (max. 100 MB), celkem nejvýš 30 souborů na cestu. K souboru jde dát popisek (max. 255 znaků), otevřít ho zvětšený (video se přehraje) a smazat. Typ souboru se ověřuje podle obsahu, ne podle přípony. Aplikace fotky před nahráním zmenší (delší strana max. 2 048 px) a převede do JPEG. Server z obrázků odstraní metadata (EXIF včetně polohy, XMP, IPTC) a z videí MP4/MOV metadata s polohou. |
| FR-08 | Úspěchy | 54 úspěchů v pěti kategoriích (objevování, regiony, cesty, deník, komunita). Vyhodnocují se automaticky po každé změně cest, fotek a videí, deníku, seznamu přání, reakcí, rozpočtu, balicího seznamu, kvízu, výzev, tras a sledování. Získání se oznámí. U každého úspěchu se zobrazuje pokrok a vzácnost: běžný, vzácný (< 40 % cestovatelů), epický (< 15 %), legendární (< 5 %). |
| FR-09 | Body a úrovně | Body: stát 100, kontinent 250, cesta 25, úspěch 75, fotka 5 (započítá se nejvýš 100 fotek), zápisek v deníku 10 (nejvýš 200), místo v deníku 20, splněný sen 50, splněná výzva 50. K tomu úroveň a cestovatelský titul a rozpis bodů. Míle za odměny (FR-31) se do bodů nepočítají. |
| FR-10 | Sledování a přátelé | Sledování funguje jako na Instagramu (tabulka `follows`, stav `APPROVED`/`REQUESTED`). Veřejný účet jde sledovat hned, u ostatních vznikne žádost ke schválení. Uživatel může přestat sledovat, zrušit žádost, schválit nebo odmítnout žádost a odebrat sledujícího. Po přepnutí na veřejný účet se čekající žádosti schválí. Přátelé jsou ti, kdo se sledují navzájem, a jen pro ně platí žebříček podle bodů, spolucestující a zprávy bez žádosti. Seznamy: přátelé, sledující, sledovaní, žádosti. Odznak ukazuje nové žádosti (obnova po 60 s). Počty sledujících jsou vidět i u zamčeného profilu. |
| FR-11 | Soukromí profilu | Viditelnost profilu: veřejný (`PUBLIC`, každý přihlášený), soukromý (`FOLLOWERS`, výchozí, jen schválení sledující) nebo jen já (`PRIVATE`). Nastavení platí pro mapu, statistiky, úspěchy, cesty (poznámky, fotky, videa, deník), žebříček a Aktivitu. Kdo profil vidět nesmí, uvidí zamčený profil s tlačítkem Sledovat. Rozpočet, balicí seznam, seznam přání a trasy vidí vždy jen vlastník. E-mail se ostatním nikdy nezobrazuje. |
| FR-12 | Plánované trasy | Trasa přes více států má název (max. 100 znaků), nejvýš 30 zastávek v pořadí, termíny a poznámku (max. 5 000 znaků). Zobrazí se na mapě s odhadem vzdálenosti. Trasu jde jedním krokem převést na cesty, pokud mají všechny zastávky data. Budoucí zastávky se stanou plánovanými cestami s odpočtem (FR-37). Trasu vidí jen vlastník. |
| FR-13 | Lokalizace, vzhled a rozložení | Čeština, angličtina, španělština a němčina a tmavý režim. Volba se ukládá k účtu, nepřihlášenému se jazyk zvolí podle prohlížeče. Na počítači (od 1 024 px) je postranní panel, do 1 279 px jen s ikonami. Na telefonu je plovoucí spodní menu s pěti sekcemi (Domů, Objevovat, Komunita, Hra, Profil; administrátor má navíc Admin) a záložky uvnitř sekcí. |
| FR-14 | Administrace | Přehled provozu: uživatelé (noví a aktivní za 30 dní), cesty, fotky a úložiště, trasy (dokončené), sledování, zablokované účty, přihlášení a neúspěšná přihlášení za 7 dní. Dále graf aktivity (výchozí 30 dní, max. 90), 10 nejnavštěvovanějších států a odznak s počtem nahlášeného obsahu ve frontě. |
| FR-17 | Moderace obsahu | Fronta nahlášeného obsahu je seskupená podle obsahu a seřazená podle počtu nahlášení. U každé položky jsou důvody, až 5 doplňujících textů a náhled až 6 fotek. Akce: ponechat, odebrat (komentář se smaže i s odpověďmi, u cesty se vymaže popisek, zpráva zmizí všem účastníkům jako po smazání odesílatelem) nebo zablokovat autora. U zprávy je jen její text a obrázky, bez odkazu na cestu; obrázky jdou smazat jen s celou zprávou a do záznamu akcí jde jen autor, ne obsah. Autor dostane upozornění bez jména administrátora. Zobrazí se posledních 50 vyřízených a každý zásah jde do záznamu akcí. Dál zůstává přehled nejnovějších fotek a poznámek s mazáním. |
| NFR-01 | Bezpečnost | Hesla se ukládají jako BCrypt hash, autorizace jde přes JWT token. Data vidí jen vlastník, ostatní podle soukromí a blokací. Administrace je jen pro roli `ROLE_ADMIN` a blokace platí okamžitě. Soubory (fotky, videa, obrázky ve zprávách) jdou přes podepsané adresy platné 60 minut (HMAC-SHA256). Server z obrázků i videí odstraní metadata s polohou. Proti path traversal je úložiště chráněné. WebSocket ověří JWT při spojení (CONNECT), odmítne zablokovaný účet a dovolí odebírat jen vlastní frontu `/user/queue/…`. Kvíz neposílá správnou odpověď. CORS je povolený jen pro adresy frontendu. |
| NFR-04 | Přístupnost | (doplnit k současnému textu) Modální okna mají roli dialogu s nadpisem, fokus zůstává v okně a po zavření se vrací na tlačítko, které okno otevřelo. Escape zavře nejvyšší okno. Kontrola nástrojem axe na šířkách 1366 a 390 px ve světlém i tmavém režimu. |
| NFR-05 | Výkon | Stránky a těžší části se načítají až při potřebě (lazy loading): mapa, grafy administrace, okno přidání cesty s oslavami, ikony úspěchů a knihovna animací jen na úvodní stránce. Hlavní stránka po přihlášení stahuje 520 kB JS (gzip 185 kB), dříve 680 kB. Obrázky jsou ve formátech AVIF/WebP. Souhrny pro žebříček a administraci počítá jeden agregační dotaz. Počasí se 15 minut drží v paměti, kurzy měn 6 h v prohlížeči. Aktivita se načítá po 20 příspěvcích, zprávy po 40. Chat jde přes WebSocket místo dotazování. |

Dále upravit:
- **NFR-02 (minimalizace dat):** na serveru jsou teď i názvy hlavních měst pro kvíz (`quiz/capitals_{cs,en,es,de}.properties`, generované z překladů). Kurzy měn, koncepty zpráv a souhrn roku se neukládají. Upozornění se v DB neukládají, uloží se jen čas posledního otevření.
- **Tabulka aktérů:** „položkou *Admin* ve spodní liště“ změnit na „v postranním panelu (počítač) nebo ve spodním menu (telefon)“. „Komunikuje s přáteli“ změnit na „sleduje ostatní cestovatele a píše si s nimi“.

### 1.3 Omezení systému (sekce 4 specifikace)

Stávající body:
1. Pořád platí. Doplnit: místa v deníku jsou jen popis zápisku (název a volitelné souřadnice), trasy pracují jen se státy.
2. Rozšířit na všechny externí služby: Open-Meteo (počasí a vyhledání míst v deníku) a ExchangeRate-API (kurzy). Bez nich se karta počasí nezobrazí, místo se musí napsat ručně a výdaje v měně bez kurzu se do součtu nezapočítají (aplikace to oznámí).
3. Pořád platí: mapa je Natural Earth (`/world.topo.json`) bez mapových dlaždic. Přibylo: náčrt trasy v tisku deníku je jen schematický.
4. Pořád platí: obnova hesla chybí. Doplnit, že aplikace neposílá žádné e-maily, takže chybí i ověření e-mailu.
5. Pořád platí: aplikace nemá offline režim.

Nové:

6. Metadata se neodstraňují z videí WebM. Videa a fotky nahrané před 7. 12. 2026 zůstaly beze změny. Obrázek nahraný přímo přes API (mimo aplikaci) přijde o otočení z EXIF.
7. Kvíz: vlajku ze serveru lze porovnat se soubory vlajek aplikace a hlavní města dohledat v překladech. To už je hledání odpovědi jinde, ne únik dat.
8. Časové pásmo posílá prohlížeč, takže ho uživatel může změnit (posun nejvýš o jeden den, nic navíc nezíská). Ostatní „dnes“ (začátek cesty, úspěchy, žebříček) se počítá podle data serveru.
9. Backend bere při sestavení vlajky z `../travel-log/public/flags`, takže sestavení v Dockeru potřebuje celý repozitář.
10. Soubory leží na disku serveru (`app.storage.root`). Při nasazení je potřeba trvalé úložiště.
11. WebSocket používá vestavěný broker v paměti (`enableSimpleBroker`), takže zprávy v reálném čase fungují jen s jednou instancí backendu. Upozornění a počty nepřečtených se obnovují dotazováním (60 s, resp. 30 s).
12. Obchod s odměnami nabízí jen ukázkové kupony bez skutečných partnerů.
13. Nahlášenou zprávu (stejně jako komentář) může autor smazat dřív, než ji administrátor vyřídí. Administrátor pak vidí „obsah už neexistuje“ a může autora jen zablokovat. Kopie obsahu se kvůli soukromí neukládá.

---

## 2. Datový model (migrace V11–V36)

Věta „Schéma vytváří migrace Flyway `V1`–`V10`“ v `navrh-systemu.md` změnit na `V1`–`V36`. Řádek `friendships` po V31 neplatí.

### 2.1 Přehled migrací

| Migrace | Co mění | Proč (účel funkce) |
|---|---|---|
| `V11__trip_diary` | nová tabulka `trip_entries`; `trip_photos` + sloupec `entry_id`; 7 úspěchů za deník | deník cesty po dnech (nálada, místo se souřadnicemi pro mapu), fotky u zápisků |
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

### 2.2 Nové tabulky (stav po V36)

| Tabulka | Obsah | Klíčové vazby a omezení |
|---|---|---|
| `trip_entries` | zápisek deníku: den, nadpis, text, nálada, místo (název, zeměpisná šířka a délka), okamžik zápisu | N : 1 k cestě, mazání kaskádou; `CHECK` povolené nálady a souřadnice buď obě, nebo žádná |
| `wishlist_items` | uživatel, stát, okamžik přidání | unikátní dvojice uživatel – stát; stát je cizí klíč na `countries` |
| `trip_likes` | lajk cesty: cesta, uživatel, okamžik | unikátní dvojice cesta – uživatel; mazání kaskádou s cestou i účtem |
| `trip_comments` | text (max. 500 znaků), autor, okamžik vytvoření a úpravy, nadřazený komentář, adresát odpovědi | N : 1 k cestě, mazání kaskádou; `parent_id` kaskádou (se smazaným komentářem zmizí odpovědi); `reply_to_user_id` `ON DELETE SET NULL` |
| `trip_expenses` | kategorie, částka, měna, poznámka, okamžik | N : 1 k cestě, mazání kaskádou; `CHECK` povolené kategorie a částka > 0 |
| `trip_packing_items` | kategorie, kód položky ze šablony nebo vlastní text, sbaleno | N : 1 k cestě, mazání kaskádou; `CHECK` právě jedno z `item_code` a `label`, povolené kategorie |
| `quiz_results` | výsledek kola: režim, skóre, počet otázek, okamžik | N : 1 k `users`; `CHECK` režim a 0 ≤ skóre ≤ počet, počet 5–20 |
| `quiz_rounds` | rozehrané kolo: režim, otázky, počet zodpovězených a správných, začátek aktuální otázky | N : 1 k `users`; dohrané kolo se maže, zůstane jen záznam v `quiz_results` |
| `user_challenges` | splněná výzva: kód, začátek období, okamžik splnění | unikátní trojice uživatel – kód – období |
| `user_blocks` | blokující, blokovaný, okamžik | unikátní dvojice; `CHECK` nelze blokovat sám sebe; mazání kaskádou s oběma účty |
| `comment_likes` | lajk komentáře | unikátní dvojice komentář – uživatel; mazání kaskádou |
| `comment_mentions` | označený uživatel v komentáři | unikátní dvojice komentář – uživatel; mazání kaskádou s komentářem |
| `mile_transactions` | pohyb mílí: částka (kladná připsání, záporná útrata), důvod, odkaz (`ref`), okamžik | unikátní trojice uživatel – důvod – `ref` (tutéž odměnu nejde vyzvednout dvakrát); `CHECK` povolené důvody |
| `reward_purchases` | kód odměny, cena, ukázkový kód kuponu a platnost, okamžik | N : 1 k `users`; `CHECK` cena > 0 |
| `content_reports` | nahlašující, typ (cesta, komentář, zpráva) a ID cíle, cesta (u zprávy prázdná), autor obsahu, důvod, podrobnosti, okamžik a výsledek vyřízení, vyřizující | unikátní trojice nahlašující – typ – cíl; `CHECK` typ, důvod a výsledek; s cestou zaniknou i nahlášení; `resolved_by` `ON DELETE SET NULL` |
| `trip_companions` | označený spolucestující u cesty, okamžik | unikátní dvojice cesta – uživatel; mazání kaskádou |
| `follows` | sledující, sledovaný, stav (schváleno / žádost), okamžik vytvoření a schválení | unikátní dvojice ve směru sledující → sledovaný; `CHECK` stav a nelze sledovat sám sebe; přátelství = vzájemné schválené sledování (neukládá se) |
| `conversations` | typ (osobní / skupina), název skupiny, klíč osobní konverzace, zakladatel, okamžik poslední zprávy | unikátní `direct_key` („menší_id:větší_id“), mezi dvěma lidmi nejvýš jedna osobní konverzace; zakladatel `ON DELETE SET NULL` |
| `conversation_members` | účastník, stav (aktivní / žádost o zprávu), okamžik vstupu, poslední přečtená zpráva | unikátní dvojice konverzace – uživatel; mazání kaskádou s konverzací i účtem |
| `messages` | odesílatel, text (max. 2 000 znaků), sdílená cesta, citovaná zpráva, okamžik odeslání a smazání | N : 1 ke konverzaci, mazání kaskádou; sdílená cesta a citovaná zpráva `ON DELETE SET NULL` |
| `message_images` | cesta k obrázku, pořadí v albu | unikátní dvojice zpráva – pořadí; mazání kaskádou se zprávou |
| `message_reactions` | kód reakce (`HEART`, `LAUGH`…), uživatel, okamžik | unikátní dvojice zpráva – uživatel (nejvýš jedna reakce na zprávu) |

### 2.3 Změny tabulek z V1–V10

- `users`: + `notifications_seen_at` (V23).
- `user_settings`: + `activity_audience` (V18), po V31 hodnoty `ONLY_ME` / `FOLLOWERS` / `EVERYONE`, výchozí `FOLLOWERS`; `profile_visibility` po V31 `PUBLIC` / `FOLLOWERS` / `PRIVATE` (dříve `FRIENDS`), výchozí `FOLLOWERS`.
- `user_visited_countries`: + `route_id` → `planned_routes` `ON DELETE SET NULL` (V13); + `budget_amount`, `budget_currency` s `CHECK` (obě, nebo žádná, částka > 0) (V15).
- `trip_photos`: + `entry_id` → `trip_entries` `ON DELETE SET NULL` (V11), po smazání zápisku fotka zůstane v galerii.
- `user_achievements`: + `shared_at`, `share_note` (V24).
- `achievements`: +23 úspěchů (V11: 7, V12: 3, V14: 2, V15: 2, V16: 1, V17: 6, V20: 2), celkem 54.

### 2.4 Odstraněné tabulky a sloupce

- `friendships` (V31): nesměrové přátelství nahradilo sledování v `follows` (řádek pro každý směr). Převod dat: přijaté přátelství → dvě schválená sledování; čekající žádost → u veřejného profilu schválené sledování, jinak žádost `REQUESTED`.
- `recap_shares` (vytvořena ve V27, smazána ve V32): odebrané sdílení shrnutí roku.
- `messages.image_path` (V34): jeden obrázek nahradila tabulka `message_images`; dosavadní obrázky se přesunuly jako první obrázek zprávy.

### 2.5 Rozhodnutí v datovém modelu (do textu práce)

- **V DB jen nutná data:** nálady, kategorie výdajů a balení, položky šablony balicího seznamu, kódy odměn, úspěchů a reakcí se ukládají jako kódy, texty a emoji dodává frontend. Kurzy měn, splnění snu ze seznamu přání ani upozornění se neukládají (počítají se), přátelství se odvozuje ze vzájemného sledování, definice výzev a denních úkolů jsou v kódu.
- **Ochrana proti dvojímu vyzvednutí odměny v DB:** unikátní `(user_id, reason, ref)` v `mile_transactions`, kde `ref` je den, případně den a kód úkolu. Míle jsou kniha pohybů (zůstatek = součet), ne přepisovaný sloupec.
- **Kvíz bez možnosti podvádět:** `quiz_rounds` drží otázky a průběh kola na serveru (včetně začátku otázky kvůli časovému limitu), klient neposílá skóre.
- **`CHECK` „buď, anebo“:** souřadnice zápisku, rozpočet (částka i měna, nebo nic), položka balicího seznamu (právě jedno z `item_code` / `label`), sebe nelze blokovat ani sledovat.
- **Jedinečnost dvojic unikátními indexy:** lajky, označení, spolucestující, přání, blokace, sledování, reakce na zprávu, nahlášení. Osobní konverzace je jedinečná díky `direct_key`.
- **Promyšlené mazání:** obsah cesty se maže kaskádou s cestou. Kde má záznam přežít, je `ON DELETE SET NULL`: fotka bez zápisku, cesta bez trasy, zpráva bez sdílené cesty nebo citace, konverzace bez zakladatele, nahlášení bez vyřizujícího.
- **Omezení MySQL:** u `messages` nemůže být `CHECK` „aspoň text, obrázek nebo cesta“, protože MySQL nedovolí kontrolní podmínku nad sloupcem s cizím klíčem `ON DELETE SET NULL`. Pravidlo hlídá aplikace. Smazaná zpráva se nemaže fyzicky (`deleted_at`), aby v konverzaci zůstalo „smazáno“.
- **Migrace s převodem dat:** V23, V31 a V34 ukazují, že se schéma vyvíjí jen novými migracemi bez ztráty dat, použité migrace se neupravují. Odebraná funkce se uklidí novou migrací (V27 → V32).

---

## 3. REST API – nové a změněné endpointy

Doplnit do tabulky v `navrh-systemu.md`. Řádek „Přátelé a profily“ nahradit (žádosti o přátelství `/api/friends/requests*` už neexistují).

| Modul | Endpointy |
|---|---|
| Účet | navíc `GET /api/users/username-available` |
| Sledování | `POST` / `DELETE /api/follows/{userId}`, `POST /api/follows/requests/{userId}/approve`, `DELETE /api/follows/followers/{userId}`, `GET /api/follows/requests`, `GET /api/follows/requests/count`, `GET /api/follows/followers`, `GET /api/follows/following`, `GET /api/follows/counts` |
| Přátelé a Aktivita | `GET /api/friends`, `GET /api/friends/feed` (rozsah a kurzor `before`), `GET /api/friends/feed/mine` |
| Profily | `GET /api/profiles/search?q=`, `GET /api/profiles/{userId}`, `GET /api/profiles/trips/{tripId}`, `GET /api/profiles/trips/{tripId}/owner` |
| Blokování | `GET /api/blocks`, `PUT` / `DELETE /api/blocks/{userId}` |
| Cesty – deník | `POST /api/visits/{id}/entries`, `PUT` / `DELETE /api/visits/{id}/entries/{entryId}` |
| Cesty – rozpočet | `PUT /api/visits/{id}/budget`, `POST /api/visits/{id}/expenses`, `DELETE /api/visits/{id}/expenses/{expenseId}` |
| Cesty – balicí seznam | `POST /api/visits/{id}/packing`, `PUT` / `DELETE /api/visits/{id}/packing/{itemId}` |
| Cesty – spolucestující | `PUT /api/visits/{id}/companions`, `DELETE /api/visits/{id}/companions/me`, `GET /api/visits/tagged` |
| Reakce | `GET /api/trips/{tripId}/reactions`, `PUT` / `DELETE /api/trips/{tripId}/like`, `POST /api/trips/{tripId}/comments`, `PUT` / `DELETE /api/trips/{tripId}/comments/{commentId}`, `PUT` / `DELETE /api/trips/{tripId}/comments/{commentId}/like`, `GET /api/trips/{tripId}/mention-candidates` |
| Seznam přání | `GET /api/wishlist`, `PUT` / `DELETE /api/wishlist/{countryCode}` |
| Upozornění | `GET /api/notifications`, `POST /api/notifications/seen` |
| Veřejná ukázka | `POST /api/users/demo?language=cs` – přihlášení jako demo uživatel bez hesla, existuje jen s `DEMO_ENABLED=true` (jinak 404) |
| Úspěchy | navíc `PUT` / `DELETE /api/achievements/{code}/share` |
| Kvíz a výzvy | `POST /api/quiz/rounds`, `GET /api/quiz/rounds/{id}/flags/{index}`, `POST /api/quiz/rounds/{id}/answers`, `GET /api/quiz/stats`, `GET /api/challenges` |
| Odměny | `GET /api/rewards`, `POST /api/rewards/checkin`, `POST /api/rewards/wheel/spin`, `POST /api/rewards/quests/{code}/claim`, `POST /api/rewards/quests/bonus/claim`, `POST /api/rewards/shop/{code}/buy` |
| Nahlášení | `POST /api/reports`; administrace: `GET /api/admin/reports`, `GET /api/admin/reports/count`, `POST /api/admin/reports/{targetType}/{targetId}/resolve` |
| Zprávy | `GET /api/conversations`, `GET /api/conversations/unread`, `GET /api/conversations/{id}`, `POST /api/conversations/direct/{userId}`, `POST /api/conversations/groups`, `POST /api/conversations/{id}/members`, `PUT /api/conversations/{id}/name`, `DELETE /api/conversations/{id}/members/me`, `POST /api/conversations/{id}/accept`, `POST /api/conversations/{id}/decline`, `GET` / `POST /api/conversations/{id}/messages`, `DELETE /api/conversations/{id}/messages/{messageId}`, `PUT` / `DELETE /api/conversations/{id}/messages/{messageId}/reaction`, `POST /api/conversations/{id}/read` |
| WebSocket (STOMP) | spojení `/ws` (JWT v rámci `CONNECT`), klient odebírá `/user/queue/chat` (nové zprávy, reakce, smazání, „píše…“), posílá `/app/typing` |

Hlavička `X-Time-Zone` (časové pásmo prohlížeče, např. `Europe/Prague`) se posílá u odměn a výzev.

---

## 4. Návrhová rozhodnutí (do SDD a textu práce)

- **Sledování místo přátelství (V31).** Řádek v `follows` pro každý směr se stavem `APPROVED` / `REQUESTED`. Veřejný účet = sledování hned, soukromý = žádost. Přátelé se neukládají, jsou to dvojice se vzájemným schváleným sledováním. Proč: odpovídá to modelu, který uživatelé znají (Instagram), a jednosměrný vztah jde rozšířit (počty sledujících, žádosti) bez další tabulky.
- **Viditelnost na jednom místě.** `ProfileVisibility.allows` rozhoduje pro profil, cesty, Aktivitu, žebříček i reakce. Navíc blokace (`user_blocks`) platí oboustranně. Obsah jen pro sledující se nikdy neukáže neschváleným ani zmíněným (@), kteří cestu vidět nesmí: dostanou upozornění bez textu a uvidí zamčenou cestu.
- **Upozornění se neukládají.** Skládají se dotazem z lajků, komentářů, zmínek, sledování, spolucestujících a nahlášení; ukládá se jen `users.notifications_seen_at`. Proč: žádná duplicita dat a smazaný lajk sám zmizí i z upozornění.
- **Zprávy.** Konverzace (osobní s `direct_key` nebo skupina), členství se stavem (aktivní / žádost o zprávu) a poslední přečtenou zprávou. Přátelé píšou rovnou, ostatním přijde žádost. Doručení přes WebSocket (STOMP, vestavěný broker), REST zůstává pro historii a odesílání. Autorizace WebSocketu: JWT v rámci `CONNECT` (prohlížeč u WebSocketu neumí poslat hlavičku `Authorization`), odebírat jde jen vlastní frontu `/user/queue/…`. Administrátor soukromé zprávy nečte.
- **Soubory na disku, ne v DB.** Fotky, videa a obrázky ve zprávách leží pod `app.storage.root` s náhodným názvem (UUID), v DB je jen relativní cesta. Typ se určuje podle obsahu souboru. Soubory se mažou až po potvrzení transakce, při zrušené transakci se nový soubor uklidí. Přístup přes podepsané adresy (HMAC-SHA256, platnost 60 min), takže `<img>` a `<video>` nepotřebují token a odkaz nejde podvrhnout.
- **Odstranění metadat na serveru.** Obrázky (`ImageMetadata`): z JPEG, PNG a WebP se vystřihnou bloky s metadaty (EXIF, XMP, IPTC, komentáře, data za koncem obrázku), obrazová data se nemění, barevný profil ICC zůstane. Videa MP4/MOV (`VideoMetadata`): boxy `udta`, `meta` a XMP se přejmenují na `free` a přepíšou nulami. Proč přepsání a ne mazání: posunula by se data videa a rozbily odkazy v tabulkách stop; takhle se zachová velikost i odkazy a není potřeba ffmpeg. Prohlížeč fotky čistí už před nahráním (překreslení přes canvas), server je pojistka pro jiné klienty.
- **Překlady ve frontendu.** Texty v `src/data/locales/{cs,en,es,de}.ts` klíčované kódy z DB (ISO kód státu, kód kontinentu, kód úspěchu). Výjimka: názvy hlavních měst pro kvíz má i server (generované z překladů skriptem, shodu hlídá test). Obecné texty (ano, ne, zrušit…) jsou v `common.*`.
- **Den podle uživatele.** Denní odměny a výzvy počítají „dnes“ v časovém pásmu z hlavičky `X-Time-Zone` (`UserTime`): převod půlnoci uživatele do času serveru. Neplatné pásmo nebo posun mimo −12 až +14 h = pásmo serveru. Proč hlavička a ne nastavení: cestovateli se den přepne podle místa, kde právě je.
- **Kvíz bez úniku odpovědi.** Server sestaví kolo, drží ho v `quiz_rounds` a hráči posílá otázku bez kódu správného státu: vlajku jako obrázek z vlastního endpointu (bez textových metadat), u hlavních měst hotové názvy. Hráč odpovídá pořadím možnosti, skóre a časový limit počítá server.
- **Rozložení a rychlost.** Na počítači postranní panel, na telefonu plovoucí spodní menu s pěti sekcemi a záložkami uvnitř. Těžší části (mapa, grafy, okno přidání cesty, ikony úspěchů, knihovna animací) se načítají až při potřebě. Zvýraznění aktivní položky navigace je CSS přechod místo knihovny animací.
- **Jednotné prvky rozhraní.** Stavy obsahu (`LoadingState`, `ErrorState` s opakováním, `EmptyState`), potvrzení nevratných akcí (`ConfirmPopover`), modální okna (`Modal`: vrstva, Escape, fokus, zámek posouvání) a tlačítka jen ze společných tříd `.btn`.

---

## 5. Testování

### 5.1 Počty (tabulka strategie v `testovani.md`)

| Úroveň | Dříve | Nyní |
|---|---|---|
| Jednotkové testy backendu | 62 | 87 (služby, úložiště, metadata, časové pásmo, migrace) + 1 test WebSocketu |
| Modelové scénáře nad API | 8 | 26 (+ 1 test spuštění aplikace) |
| Test demo režimu (veřejná ukázka, vlastní databáze) | | 1 |
| Backend celkem | | 116 |
| Jednotkové testy frontendu | 81 | 240 ve 44 souborech |
| UI scénáře (Playwright) | | 6 (`travel-log/e2e/scenarios.spec.ts`) |

### 5.2 Modelové scénáře MS-09 až MS-26

| ID | Scénář | Kroky a očekávaný výsledek | Požadavky |
|---|---|---|---|
| MS-09 | Deník cesty | Cesta do Portugalska 1.–3. 4. 2025 s nahranou fotkou → zápisek na 1. den s nadpisem, textem, náladou, místem *Lisabon* se souřadnicemi a připojenou fotkou → odpověď ohlásí úspěch *První stránka* a fotka je přiřazená k zápisku → datum mimo termín cesty, zápisek bez obsahu a neúplné souřadnice se odmítnou (400) → neexistující (cizí) fotka vrátí 404, zápisek do cizí cesty se odmítne (403/404) → zápisky na 2. den (*Sintra*) a 3. den (*lisabon*, stejné město jinak napsané) → úspěch *Den po dni* → v rozpisu bodů 3 zápisky a 2 města → 675 XP (stát 100 + kontinent 250 + cesta 25 + fotka 5 + 3 zápisky 30 + 2 města 40 + 3 úspěchy 225) → zkrácení cesty, které by vyřadilo zápisek z termínu, se odmítne (400) → smazání zápisku: zůstanou 2 zápisky, fotka zůstane v galerii bez přiřazení a úspěch *Den po dni* se odebere | FR-20, FR-04, FR-08, FR-09, NFR-01 |
| MS-10 | Seznam přání | Přidání pěti států (Japonsko, Peru, Island, Nový Zéland, Kanada) → opakované přidání Japonska (kód velkými písmeny) nic nezdvojí, seznam má 5 položek → úspěch *Snílek* → neznámý stát 404 → cesta do Japonska s příjezdem dnes → úspěch *Splněný sen*, splněné je jen Japonsko, v rozpisu bodů 1 splněný sen → cesta do Peru s příjezdem v roce 2020 (před přidáním na seznam) sen nesplní → naplánovaná cesta na Island za 2 měsíce nic neodemkne, body se nezmění, počet států zůstane 2 a Island zůstane nesplněný → odebrání Kanady: 4 položky a úspěch *Snílek* se odebere → bez přihlášení 401 | FR-21, FR-08, FR-09, FR-37, NFR-01 |
| MS-11 | Reakce na cesty | Cesta do Norska s poznámkou *Fjordy*, autorku a přítele spojuje vzájemné sledování → přítel lajkuje, opakovaný lajk se nezdvojí (1 lajk) → komentář *Nádherné fotky!*, který autor komentáře může smazat → prázdný komentář 400 → vlastník svou cestu lajkovat nemůže (400), odpoví komentářem → vlastník dostane upozornění na lajk i komentář, v přehledu Aktivita reakce nejsou → v Aktivitě přítele je u cesty 1 lajk, 2 komentáře, poznámka cesty bez rozpočtu, lajkující a 2 poslední komentáře ve správném pořadí → cizí uživatel reakce nevidí ani nelajkuje (403) → přítel nesmaže komentář vlastníka (403) → vlastník smaže komentář přítele (zbude 1) → přítel zruší lajk (0) | FR-22, FR-29, FR-10, FR-11, NFR-01 |
| MS-12 | Rozpočet cesty | Cesta do Itálie → rozpočet 20 000 CZK se uloží → částka bez měny, neplatná měna („euro“), záporná částka a neznámá kategorie výdaje se odmítnou (400) → výdaj 24,5 EUR za jídlo s poznámkou *Pizza v Neapoli* a 3 200 CZK za dopravu → cesta má 2 výdaje → cizí uživatel výdaj nepřidá (403/404) → na veřejném profilu se rozpočet ani výdaje nezobrazí → smazání výdaje (zbude 1) → zrušení rozpočtu | FR-23, FR-11, NFR-01 |
| MS-13 | Balicí seznam | Naplánovaná cesta do Španělska (za 10 dní) → návrh 4 položek ze šablony (občanský průkaz, kartáček a pasta, plavky, opalovací krém) → opakovaný návrh nic nezdvojí, vlastní položka *Šnorchl* se přidá (5 položek) → položka bez textu a položka s kódem i vlastním textem zároveň se odmítnou (400) → po sbalení všech 5 položek úspěch *Připraven na cestu* → smazáním položky klesne seznam na 4 (pod limit 5) a úspěch se odebere | FR-24, FR-08, FR-37 |
| MS-14 | Kvíz a výzvy | Kolo vlajek sestaví server: 10 otázek, 4 možnosti, limit 15 s → neznámý režim 400 → otázka neprozradí odpověď (bez textu otázky i kódu státu), vlajku vydá server jako SVG bez názvu státu; cizímu hráči a neexistující otázce 404 → odpověď do cizího kola 404, mimo pořadí a neplatná možnost 400 → správná odpověď: vyhodnocena jako správná, vrátí pořadí správné možnosti a stát (až po odpovědi), skóre 1 → opakovaná odpověď 400 → po vypršení limitu (začátek otázky posunutý o 30 s) se ani správná volba nezapočítá, skóre zůstane 1 → nové kolo hlavních měst zahodí nedohrané (odpověď do starého kola 404) → 10/10: ve statistice 1 kolo, úspěchy *Kvízový nováček* a *Bez chyby* → smíšené kolo 6/10 → statistika 2 kola, 16 správných, nejlepší výsledek 100 % → přehled výzev: 3 týdenní a 2 měsíční, pokrok nepřesáhne cíl, splněné výzvy se uloží → opakované načtení nic nového neuloží, splněné výzvy jsou v rozpisu bodů | FR-25, FR-26, FR-08, FR-09, NFR-01 |
| MS-15 | Sdílení aktivity | Přítelkyně zapíše cestu do Itálie, cizí cestovatel do Portugalska → výchozí publikum aktivity jsou sledující; v přehledu je cesta přítelkyně, cizí cesta není ani v přehledu „Vše“ → sdílení se všemi se uloží, ale bez veřejného profilu se v „Vše“ neprojeví → s veřejným profilem je cesta v „Vše“ (spolu s cestou přítelkyně), ne v „Sledovaných“, a jde otevřít (200) → vlastní aktivita se v přehledu neopakuje, neplatný rozsah 400 → uložení nastavení bez publika ho nezmění → „jen mně“: aktivitu přítelkyně nevidí ani přítel, její profil zůstane viditelný → stránkování po 22 dalších cestách: 20 nejnovějších, další stránka (kurzor `before`) 3 starší bez opakování, pak prázdná; vlastní aktivita stejně 20 + 3 → neplatný kurzor 400 | FR-27, FR-10, FR-11 |
| MS-16 | Blokování a úprava komentářů | Přátelé, cesta do Španělska na veřejném profilu → komentář *Krása* jde upravit a zatím není upravený → úprava na *Krása!* (mezery se ořežou) a označení jako upravený → vlastník cesty cizí komentář neupraví (403), prázdný text 400 → vlastník komentář smí smazat, ne upravit → náhled v Aktivitě nese id a příznaky komentáře → odpověď a odpověď na odpověď tvoří vlákno o jedné úrovni (3 komentáře, obě odpovědi patří k hlavnímu, druhá je adresovaná autorce první) → lajk komentáře (1), vlastní komentář lajkovat nejde (400) → v náhledu 1 hlavní komentář se 2 odpověďmi a 1 lajkem, celkem 3 komentáře → zrušení lajku → zablokování: přátelství se zruší, zablokovaný nevidí profil, reakce (403), nelajkuje (403), nemůže sledovat (400), nenajde blokujícího hledáním ani jeho cestu v „Vše“; blokující vidí jen svou odpověď → sebe zablokovat nelze (400) → seznam zablokovaných → odblokování: komentáře jsou zase 3, profil viditelný → smazání komentáře odstraní i odpovědi | FR-28, FR-22, FR-10, FR-11, NFR-01 |
| MS-17 | Upozornění | Žádost o sledování soukromého účtu → sledovaná dostane upozornění na žádost, po schválení žadatel upozornění na přijetí → přepnutí na veřejný profil, cesta do Chorvatska → označení přečtených (204), 0 nepřečtených → lajk cesty, komentář, odpověď vlastnice, odpověď na odpověď a lajk komentáře → vlastnice má 4 nepřečtená v pořadí lajk komentáře, odpověď, komentář cesty, lajk cesty → autorka komentáře dostane upozornění na odpověď → přečtení vynuluje počet → po zablokování uživatele jeho upozornění zmizí → bez přihlášení 401 | FR-29, FR-10, FR-22, FR-28, NFR-01 |
| MS-18 | Sdílení úspěchu | Přátelé, cesta do Polska → úspěch *První krok* je získaný, ale do Aktivity se sám nedostane → sdílení s popiskem *Konečně!* (mezery se ořežou, uloží se čas sdílení) → nezískaný úspěch *Globetrotter* sdílet nejde (400), popisek nad 280 znaků 400 → v Aktivitě přítele je úspěch i popisek → „moje aktivita“: publikum sledující, 1 sledující, vlastní cesta i sdílený úspěch → se soukromým profilem je publikum „jen já“ → úprava popisku na *Polsko!* se projeví v Aktivitě → zrušení sdílení: úspěch z Aktivity zmizí | FR-30, FR-08, FR-27, FR-11 |
| MS-19 | Odměny za míle | Začátek: 0 mil, denní odměna k vyzvednutí (den 1), 3 denní úkoly → denní odměna +10 mil, série 1, podruhé týž den 400 → kolo štěstí: výhra odpovídá výseči kola, zůstatek 10 + výhra, druhé točení 400 → nesplněný úkol vyzvednout nejde (400) → po činnostech dne (cesta, lajk a komentář cizí veřejné cesty, kvíz 7/10, zápisek v deníku, stát na seznamu přání, fotka) jdou vyzvednout všechny 3 úkoly, opakovaně 400 → bonus za všechny úkoly: zůstatek + 3 × 20 + 30 mil, nic dalšího k vyzvednutí → obchod: na *Vstup do letištního salonku* míle nestačí (400), neznámá odměna 404 → *Extra točení kolem* přidá 1 točení a jde zatočit (200) → po připsání 1 000 mil *Sleva 10 % na letenky* za 550 mil → kupon s kódem `TL-XXXXXXXX` a platností → bez přihlášení 401 | FR-31, NFR-01 |
| MS-20 | Nahlášení obsahu | Cesta do Řecka s poznámkou *Nevhodný popisek*, přítel ji okomentuje *Kupte levné hodinky!* → nahlášení cesty jako urážlivé s popisem (204), opakované nahlášení se nezapočítá (204) → vlastní obsah nahlásit nejde (400), uživatel, který cestu nevidí, 404, neznámý důvod 400 → dva uživatelé nahlásí komentář jako spam → běžný uživatel do fronty nesmí (403) → fronta: 2 položky, komentář (2× spam) před cestou (1), s textem obsahu a popisem nahlášení; 2 otevřené → odebrání komentáře: zmizí a autor dostane upozornění od moderátora bez jména, se státem cesty; vyřízené nahlášení znovu 404 → ponechání cesty: popisek zůstane, fronta je prázdná, ve vyřízených s výsledkem „ponecháno“ → nové nahlášení cesty a odebrání: popisek se vymaže, autorka dostane upozornění → nahlášení další cesty (Albánie) a zablokování autorky: přihlášení nejde → záznam akcí obsahuje vyřízení nahlášení, smazání komentáře, vymazání poznámky a blokaci | FR-33, FR-17, FR-15, FR-16, FR-29, NFR-01 |
| MS-21 | Spolucestující | Autorka a dva přátelé, cesta do Norska → označit cizího uživatele (není přítel) ani sebe nejde (400), cizí cestu upravit nejde (404) → označení dvou přátel → v Aktivitě je u cesty 2 spolucestujících, označený má cestu v přehledu označených cest i s autorkou a dostane upozornění → úprava seznamu na jednoho přítele, odebraný už cestu u sebe nemá → označený se sám odebere (204), podruhé 404, cesta je bez spolucestujících → po zablokování mezi autorkou a označeným označení zmizí u obou | FR-34, FR-10, FR-28, FR-29 |
| MS-22 | Označení v komentáři | Cesta do Portugalska s výchozím soukromím; komentující je přítel autorky i uživatele, který přítelem autorky není → návrhy bez hledání: první je autorka, cestu vidí → hledáním jde najít kohokoli, u uživatele mimo okruh autorky je vidět, že cestu neuvidí → komentář se třemi @zmínkami nese 3 zmínky → kdo cestu nevidí, dostane upozornění bez textu komentáře a bez státu, cestu neotevře (403), zjistí jen autorku → přítelkyně autorky dostane upozornění na zmínku → autorka dostane jen upozornění na komentář, ne na zmínku → náhled komentáře v Aktivitě má 3 zmínky → úprava textu bez zmínek: 0 zmínek, upozornění na zmínku zmizí | FR-22, FR-29, FR-11, NFR-01 |
| MS-23 | Sledování jako na Instagramu | Soukromý účet (výchozí) s cestou do Chorvatska → sledování je žádost: žadatel profil ani cestu nevidí (403), počet sledujících je 0, sledovaná vidí žádost a 1 příchozí žádost a dostane upozornění → schválení: žadatel vidí profil i cestu (200), vztah „sleduji“, přáteli nejsou, cesta je v jeho Aktivitě → veřejný účet jde sledovat hned: vzájemné sledování = přátelé, upozornění na nového sledujícího, počty 1 sledující, 1 sledovaný, 1 přítel → přepnutí na veřejný účet schválí čekající žádost třetího uživatele → přestat sledovat: opačné sledování trvá, přáteli už nejsou, podruhé 404 → odebrání sledujícího: odebraný už nikoho nesleduje | FR-10, FR-11, FR-29 |
| MS-24 | Soukromé zprávy | Konverzace přátel je hned aktivní a jde psát, druhá strana otevře tutéž, prázdná se v seznamu neukazuje → text (201, mezery se ořežou), album 2 obrázků s funkčními odkazy, sdílená cesta do Portugalska → 11 obrázků a prázdná zpráva 400 → příjemkyně má 3 nepřečtené zprávy od nejstarší → přečtení (204): 0 nepřečtených, odesílatel vidí, kam dočetla → nečlen konverzaci nečte ani nepíše (404) → zpráva od uživatelky, která není přítelkyně, je žádost; příjemce do ní neodpoví (403) → po přijetí odpověď projde (201) a žádost zmizí → odmítnutá žádost zmizí oběma (404) → skupina s nepřítelem se odmítne (400) → skupina dvou přátel, zpráva člena dorazí ostatním (1 nepřečtená), člen skupinu přejmenuje → člen odejde (204) a skupinu už nevidí (404) → po zablokování psát nejde (403), konverzace zůstane jen ke čtení (3 zprávy), novou nejde založit (403) | FR-35, FR-10, FR-28, NFR-01 |
| MS-25 | Odpovědi, reakce a mazání zpráv | Odpověď s citací nese id, text a odesílatele citované zprávy → citovat zprávu z jiné konverzace nejde (404) → reakce ❤ a její změna na 🔥 (jedna reakce na člověka) → reakce druhého člena (2) → neznámá reakce 400, nečlen 404 → zrušení reakce (1) → cizí zprávu smazat nejde (403), vlastní zprávu s obrázkem ano (204) → zůstane zástupná zpráva bez textu a obrázků, citace v odpovědi je označena jako smazaná → na smazanou zprávu nejde odpovědět ani reagovat (400) → administrátor smaže účet odesílatele: zmizí jeho zprávy i reakce, ostatním zůstanou 2 zprávy a citace se jen odpojí | FR-35, FR-15, NFR-01 |
| MS-26 | Nahlášení zprávy | Přátelé si píšou, jeden pošle text *Urážka* s obrázkem → příjemkyně ji nahlásí jako urážlivou s popisem (204), opakované nahlášení se nezapočítá (204) → vlastní zprávu nahlásit nejde (400), nečlen konverzace 404 → cizí uživatelka pošle nevyžádanou žádost o zprávu, příjemkyně ji nahlásí bez přijetí (204) → fronta: 2 položky, u zprávy text, obrázek s funkčním odkazem, bez cesty, autor a popis nahlášení; jiná zpráva konverzace ve frontě není → odebrání: zpráva je u obou smazaná, autor dostane upozornění bez jména, cesty i textu → smazanou zprávu nahlásit nejde (400) → nahlášení jiné zprávy a ponechání: zpráva zůstane → zablokování autorky žádosti: přihlášení nejde, fronta je prázdná → záznam akcí obsahuje smazání zprávy, ale ne její text | FR-33, FR-17, FR-35, FR-29, NFR-01 |

Doplněk k MS-25 je test WebSocketu (`ChatWebSocketTest`): nová zpráva, přečtení a „píše…“ dorazí příjemci okamžitě; bez tokenu se klient nepřipojí. Souhrn roku na profilu testuje frontend (`yearInReview.test.tsx`).

### 5.3 Opravy řádků MS-01 až MS-08

MS-01, MS-02, MS-07 a MS-08 beze změny. Tyto řádky nahradit:

| ID | Scénář | Kroky a očekávaný výsledek | Požadavky |
|---|---|---|---|
| MS-03 | Fotky a videa z cesty | Nahrání fotky → fotka má podepsaný odkaz, který funguje bez přihlášení → pozměněný podpis vrátí 403 → video MP4 se uloží jako médium cesty a jde přehrávat po částech (206) → video odemkne úspěch *Filmař*, ale do úspěchu *Fotograf* ani do bodů za fotky se nepočítá → cizí uživatel cestu s výchozím soukromím neotevře (403), autor ano (2 média), neexistující cesta 404 → smazání videa → soubor, který není obrázek ani video, se odmítne (400) → cizí uživatel fotku nesmaže → vlastník ji smaže | FR-04, FR-08, FR-09, FR-11, NFR-01 |
| MS-04 | Plánovaná trasa | Trasa přes Rakousko a Švýcarsko s proběhlými daty se dokončí → vzniknou 2 cesty a úspěch *Plánovač* → opakované dokončení se odmítne (400) → trasa s budoucí zastávkou se převede na 1 naplánovanou cestu s odkazem na trasu, body se nezmění → smazáním trasy (204) cesta zůstane, jen bez odkazu → cizí uživatel trasu nevidí | FR-12, FR-37, FR-08, FR-09 |
| MS-05 | Sledování a soukromí | Hledání najde cestovatele bez e-mailu → výchozí soukromý účet: sledování je žádost → schválit ji může jen sledovaný (cizí pokus 404) → vzájemné sledování = přátelé, úspěch *Společenský typ* → schválený sledující profil vidí, cizí uživatel ne (bez cest) → cesta přítele je v Aktivitě i žebříčku → soukromý profil zmizí i přátelům a ze žebříčku → veřejný profil vidí každý | FR-10, FR-11, NFR-01 |
| MS-06 | Administrace | Běžný uživatel do administrace nesmí (403) → administrátor zapíše cestu a začne sledovat uživatele jako cestovatel → blokace: platný token přestane fungovat (401), přihlášení vrátí 403 a účet zmizí z hledání i profilů (404) → sebe zablokovat nelze (400) → odblokování → historie přihlášení obsahuje blokovaný pokus i špatné heslo → smazání uživatele, jeho přihlášení vrátí 401 → záznam akcí obsahuje blokaci, odblokování i smazání → přehled a graf aktivity za 30 dní | FR-14, FR-15, FR-16, NFR-01 |

---

## 6. Nesoulady k rozhodnutí

1. ~~**Nahlašování soukromých zpráv.**~~ Vyřešeno 7. 12. 2026 doplněním funkce: účastník nahlásí cizí zprávu, administrátor vidí jen ji (FR-33, FR-17, FR-35, migrace V36, scénář MS-26). Žádný další nesoulad není otevřený.
