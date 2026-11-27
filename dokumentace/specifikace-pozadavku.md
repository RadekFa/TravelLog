# Travel Log – specifikace požadavků (aktualizace)

Tento dokument doplňuje a aktualizuje původní *Software Requirements Specification* (`Travel Log - SRS.pdf`) podle stavu aplikace po dokončení implementace. Požadavky mají identifikátory, na které odkazují modelové scénáře v dokumentu [testovani.md](testovani.md).

## 1. Aktéři a role

| Aktér | Popis |
|---|---|
| Návštěvník | Nepřihlášený uživatel. Vidí úvodní stránku, může se zaregistrovat nebo přihlásit. |
| Cestovatel (`ROLE_USER`) | Eviduje cesty, plánuje trasy, sbírá úspěchy a komunikuje s přáteli. |
| Administrátor (`ROLE_ADMIN`) | Má všechna oprávnění cestovatele a navíc přístup do administrace (statistiky, správa uživatelů, moderace, záznamy). |

Administrátor není samostatný typ účtu – je to cestovatel s rozšířeným oprávněním. Do administrace vstupuje položkou *Admin* ve spodní liště.

## 2. Funkční požadavky

| ID | Požadavek | Upřesnění |
|---|---|---|
| FR-01 | Registrace a přihlášení | Registrace e-mailem, heslem (min. 8 znaků, velké písmeno a číslice), přezdívkou, jménem a datem narození. Přihlášení vrací JWT token platný 24 hodin; po vypršení je uživatel automaticky odhlášen. |
| FR-02 | Správa účtu | Úprava jména, přezdívky a data narození, změna hesla s ověřením současného hesla, profilová fotka s ořezem, zrušení účtu s potvrzením heslem (smaže i soubory). E-mail se nemění. |
| FR-03 | Zápis cest | Cesta = jeden stát, termín (příjezd ≤ odjezd), nepovinný způsob dopravy (letadlo, auto, vlak, autobus, loď, kolo), nepovinná poznámka (max. 5 000 znaků) a fotky přímo ve formuláři. Cestu lze upravit a smazat. Uložení oslaví zvolená animace (konfety, letadla, ohňostroj, cestovní emoji, razítko do pasu nebo náhodně). |
| FR-04 | Fotky z cest | Nahrání fotek JPEG, PNG a WebP (max. 10 MB na soubor, 30 na cestu), popisky, zvětšené zobrazení, mazání. Typ souboru se ověřuje podle obsahu, ne podle přípony. |
| FR-05 | Interaktivní mapa a statistiky | Mapa světa s obarvenými navštívenými státy a vyznačeným domovem (klik otevře detail státu, malé státy mají klikací bod), přiblížení a posun, zobrazení přes celou obrazovku, počet a podíl navštívených států, počet kontinentů, cest a dní na cestách, pokrok po kontinentech a k osobnímu cíli, poslední cesty. |
| FR-06 | Encyklopedie států | Seznam 196 států s vyhledáváním (i podle hlavního města) a filtry podle kontinentu a stavu návštěvy. Detail státu: počet obyvatel, rozloha, hustota zalidnění, hlavní město, jazyk, měna, místní čas s rozdílem vůči uživateli, kontinent, mapa polohy s hlavním městem, vlastní návštěvy a nejbližší státy. |
| FR-07 | Počasí | Aktuální počasí v hlavním městě státu, hodinová předpověď na 24 hodin a předpověď na 7 dní (teploty, srážky, pocitová teplota, vlhkost, vítr, východ a západ slunce). |
| FR-08 | Úspěchy | 31 úspěchů ve čtyřech kategoriích (objevování, regiony, cesty, komunita). Vyhodnocují se automaticky po každé změně cest, fotek, tras a přátelství; získání se oznámí. U každého úspěchu se zobrazuje pokrok a vzácnost (podíl cestovatelů, kteří ho mají). |
| FR-09 | Body a úrovně | Zkušenostní body za státy, kontinenty, cesty, úspěchy a fotky, úroveň a cestovatelský titul, rozpis bodů a shrnutí aktuálního roku. |
| FR-10 | Přátelé | Vyhledání cestovatele, žádost o přátelství, přijetí, odmítnutí a zrušení, odebrání přítele, aktivita přátel (nové cesty a úspěchy), žebříček přátel podle bodů, odznak nových žádostí. |
| FR-11 | Soukromí profilu | Viditelnost profilu: veřejný / jen přátelé / soukromý. Nastavení platí pro mapu, cesty, fotky, úspěchy i žebříček. E-mail se ostatním nikdy nezobrazuje. |
| FR-12 | Plánované trasy | Trasa přes více států s pořadím zastávek, termíny a poznámkou, zobrazení na mapě a odhad vzdálenosti. Proběhlou trasu lze jedním krokem převést na cesty (všechny zastávky musí mít data a nesmí začínat v budoucnu). |
| FR-13 | Lokalizace a vzhled | Čeština, angličtina, španělština a němčina; tmavý režim; volba se ukládá k účtu. Nepřihlášenému návštěvníkovi se jazyk zvolí podle prohlížeče. |
| FR-14 | Administrace | Přehled provozu (uživatelé, aktivní uživatelé, cesty, fotky a úložiště, trasy, přátelství, neúspěšná přihlášení, zablokované účty), graf aktivity za 30 dní, nejnavštěvovanější státy. |
| FR-15 | Správa uživatelů | Hledání a filtrování uživatelů, změna role, blokace a odblokování, smazání. Administrátor nemůže zablokovat, smazat ani degradovat sám sebe; jiného administrátora nelze zablokovat. |
| FR-16 | Záznamy | Historie přihlášení (úspěch, špatné heslo, blokovaný účet, IP adresa, prohlížeč) a záznam všech zásahů administrátorů. |
| FR-17 | Moderace obsahu | Přehled nejnovějších fotek a poznámek všech uživatelů, smazání fotky a vymazání poznámky. |
| FR-18 | Domovská země | Uživatel si zvolí zemi, kde žije. Zobrazí se na mapě a u států se ukazuje vzdálenost od domova. |
| FR-19 | Kam příště? | Náhodný výběr dalšího cíle „hodem šipky“ do mapy s volbou kontinentu a jen nenavštívených států; z výsledku lze otevřít detail státu nebo založit trasu. |

## 3. Nefunkční požadavky

| ID | Požadavek | Naplnění |
|---|---|---|
| NFR-01 | Bezpečnost | Hesla jako BCrypt hash, autorizace JWT tokenem, přístup k datům jen vlastníkovi (ostatním podle nastavení soukromí), administrace jen pro roli `ROLE_ADMIN`, okamžitá platnost blokace, fotky přes podepsané odkazy s omezenou platností (HMAC-SHA256), ochrana proti path traversal, CORS jen pro adresy frontendu. |
| NFR-02 | Minimalizace dat | V databázi jsou jen data uživatelů a nezbytná referenční data (kódy států a úspěchů). Texty, překlady, souřadnice hlavních měst a obrázky jsou ve frontendu. Historie přihlášení se po 180 dnech maže. |
| NFR-03 | Responzivita | Rozhraní funguje od šířky 360 px po desktop, bez vodorovného posouvání (ověřuje scénář UI-05). |
| NFR-04 | Přístupnost | Ovládání klávesnicí, popisky pro čtečky obrazovky, dostatečný kontrast v obou režimech, respektování systémového nastavení „omezit pohyb“. |
| NFR-05 | Výkon | Stránky se načítají až při potřebě (lazy loading), obrázky ve formátech AVIF/WebP, souhrny pro žebříček a administraci jedním agregačním dotazem, počasí se 15 minut drží v paměti. |
| NFR-06 | Perzistence a konzistence | Relační databáze MySQL, schéma spravované migracemi Flyway, validace schématu při startu, cizí klíče a kontrolní omezení. |
| NFR-07 | Udržovatelnost | Vícevrstvá architektura, jednotný designový systém, automatické testy na třech úrovních, kontrola úplnosti překladů. |
| NFR-08 | Kompatibilita | Aktuální verze prohlížečů Chrome, Edge, Firefox a Safari. |

## 4. Omezení systému

1. Evidují se návštěvy celých států, ne měst ani regionů.
2. Počasí poskytuje služba Open-Meteo; bez připojení k internetu nebo při výpadku služby se karta počasí nezobrazí (aplikace ukáže hlášku a funguje dál).
3. Mapové podklady (hranice států Natural Earth 1 : 50 m) jsou součástí aplikace, detail státu už nezávisí na službě Google Maps.
4. Hesla nelze obnovit, protože se ukládají jen jako hash; obnova hesla e-mailem zatím není implementována.
5. Aplikace nemá offline režim.
