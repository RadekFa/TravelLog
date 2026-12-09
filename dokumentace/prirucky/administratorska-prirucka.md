# Travel Log – administrátorská příručka

Tento dokument slouží jako provozní příručka pro správce aplikace s oprávněním administrátora. Popisuje přístup do administrace, přehled provozu, vyřizování nahlášeného obsahu, správu uživatelských účtů, historii přihlášení, moderaci a záznam zásahů. Administrátorské zásahy přímo a často nevratně mění data v databázi, proto k nim přistupujte s rozvahou.

## Obsah

1. Přístup do administrace
2. První administrátorský účet
3. Přehled provozu
4. Nahlášený obsah
5. Správa uživatelů
6. Historie přihlášení
7. Moderace fotek a poznámek
8. Záznam akcí
9. Soukromí uživatelů
10. Nejčastější dotazy administrátorů
11. Kontakty a podpora

---

## 1. Přístup do administrace

- **Oprávnění:** administrace je dostupná jen účtům s rolí *Administrátor* (`ROLE_ADMIN`). Administrátor je zároveň běžný cestovatel – může zapisovat cesty, sledovat ostatní a psát si s nimi.
- **Vstup:** položka **Admin** v postranním panelu (počítač) nebo ve spodním menu (telefon). Ostatním uživatelům se položka nezobrazuje a server jejich přímé požadavky na administraci odmítne.
- **Záložky:** *Přehled*, *Nahlášené* (číslo ukazuje obsah čekající na vyřízení), *Uživatelé*, *Přihlášení*, *Moderace* a *Záznam akcí*.

## 2. První administrátorský účet

Nová instance aplikace nemá žádný výchozí účet se známým heslem. Prvního administrátora vytvoří server při startu z proměnných prostředí `ADMIN_EMAIL` a `ADMIN_PASSWORD` – jen pokud účet s tímto e-mailem ještě neexistuje. Postup nasazení popisuje [nasazeni.md](../nasazeni.md).

- Zvolte silné heslo a po prvním přihlášení ho můžete změnit v *Nastavení → Účet*.
- Další administrátory jmenujete v záložce *Uživatelé* tlačítkem **Povýšit** (kapitola 5). Doporučujeme mít aspoň dva administrátory, aby se do administrace dalo dostat i při výpadku jednoho účtu.

## 3. Přehled provozu

![Přehled administrace](snimky/a01-prehled.jpg)

Úvodní záložka shrnuje provoz celé aplikace:

| Ukazatel | Význam |
|---|---|
| Uživatelé celkem | všechny registrované účty, pod tím počet nových za posledních 30 dní |
| Aktivní uživatelé | kolik lidí se přihlásilo za posledních 7 dní |
| Cesty celkem | cesty všech uživatelů, pod tím kolik cestovatelů zapsalo cestu za 30 dní |
| Fotky z cest | počet nahraných fotek a místo, které zabírají v úložišti |
| Plánované trasy | počet tras a kolik z nich už je procestovaných |
| Sledování | počet schválených sledování mezi uživateli |
| Neúspěšná přihlášení | pokusy se špatným heslem nebo do zablokovaného účtu za 7 dní – náhlý nárůst může znamenat útok na hesla |
| Zablokované účty | účty, které se nemohou přihlásit |

Pod ukazateli je graf **Aktivita za 30 dní** (registrace, nové cesty a přihlášení uživatelé po dnech) a žebříček **Nejnavštěvovanějších zemí** (10 států s počtem cest a cestovatelů).

![Graf aktivity a nejnavštěvovanější země](snimky/a02-prehled-graf.jpg)

## 4. Nahlášený obsah

Cestovatelé mohou nahlásit cizí cestu (popisek a fotky), komentář nebo soukromou zprávu, kterou dostali. Nahlášení se sbíhají v záložce **Nahlášené**.

![Fronta nahlášeného obsahu](snimky/a03-nahlaseni.jpg)

- Fronta je seskupená podle obsahu: stejný obsah nahlášený víckrát je jedna položka s počtem nahlášení. Nejvíc nahlášený obsah je nahoře.
- U položky vidíte typ (cesta, komentář, zpráva), autora, důvody nahlášení (spam, urážlivé, nevhodné, soukromí, jiné), až 5 doplňujících textů od nahlašujících a náhled obsahu včetně až 6 fotek. U cesty jde tlačítkem **Otevřít cestu** zobrazit celý detail.
- Přepínačem nahoře přepnete mezi obsahem, který **čeká na vyřízení**, a **vyřízeným** (posledních 50 s výsledkem).

**Možnosti vyřízení:**

| Akce | Co se stane |
|---|---|
| **Ponechat** | obsah zůstane, nahlášení se uzavře |
| **Smazat popisek** (cesta) | vymaže se poznámka cesty; nevhodnou fotku smažete ikonou u jejího náhledu |
| **Smazat komentář** | komentář zmizí i s odpověďmi |
| **Smazat zprávu** | zpráva zmizí všem účastníkům konverzace, stejně jako když ji smaže odesílatel |
| **Zablokovat autora** | účet autora se zablokuje (viz kapitola 5) a nahlášení se uzavře |

Autor odstraněného obsahu dostane upozornění „Moderátor po nahlášení odstranil…“ bez jména administrátora i nahlašujícího. Každé vyřízení se zapíše do záznamu akcí.

Pokud autor obsah smaže dřív, než ho vyřídíte, položka ukáže „Obsah už neexistuje“ – nahlášení pak můžete ponechat, nebo autora zablokovat.

## 5. Správa uživatelů

![Správa uživatelů](snimky/a04-uzivatele.jpg)

Záložka **Uživatelé** obsahuje seznam všech účtů s hledáním (jméno, přezdívka, e-mail) a filtry *Všichni*, *Zablokovaní* a *Administrátoři*. U každého účtu je jméno, přezdívka, e-mail, role, počet navštívených zemí a cest, datum registrace a posledního přihlášení. Ikony vpravo:

- **Historie přihlášení** – otevře záložku *Přihlášení* filtrovanou na tento účet.
- **Zablokovat / Odblokovat** – zablokovaný účet se okamžitě odhlásí (jeho přihlášení přestane platit), nemůže se znovu přihlásit a zmizí z hledání i profilů. Po odblokování je účet i jeho obsah zase vidět.
- **Povýšit / Odebrat práva** – změna role mezi uživatelem a administrátorem.
- **Smazat** – trvalé smazání účtu po potvrzení. Smažou se i všechny cesty, fotky a videa (včetně souborů), deníky, komentáře, zprávy a sledování uživatele. **Tuto akci nelze vrátit.**

**Pojistky:** vlastní účet nemůžete zablokovat, smazat ani mu změnit roli (aby se poslední administrátor nemohl omylem zamknout). Jiného administrátora nejde zablokovat – nejdřív mu odeberte práva.

## 6. Historie přihlášení

![Historie přihlášení](snimky/a05-prihlaseni.jpg)

Záložka **Přihlášení** ukazuje pokusy o přihlášení k existujícím účtům za posledních 180 dní (starší záznamy se automaticky mažou). U každého pokusu je výsledek (*Úspěch*, *Špatné heslo*, *Zablokováno*), účet, IP adresa, prohlížeč a čas. Filtr *Neúspěšná* pomůže odhalit opakované pokusy o uhodnutí hesla.

## 7. Moderace fotek a poznámek

![Moderace](snimky/a06-moderace.jpg)

Záložka **Moderace** slouží k průběžné kontrole obsahu i bez nahlášení: ukazuje **nejnovější fotky** a **poznámky k cestám** všech uživatelů. Nevhodnou fotku smažete tlačítkem *Smazat fotku* (smaže se i soubor), nevhodnou poznámku vymažete tlačítkem *Odstranit poznámku*. Každý zásah se zapíše do záznamu akcí.

## 8. Záznam akcí

![Záznam akcí](snimky/a07-zaznam-akci.jpg)

Záložka **Záznam akcí** obsahuje všechny zásahy administrátorů: čas, kdo zásah provedl, akci a cílový účet. Zaznamenává se zablokování a odblokování, změna role, smazání uživatele, smazání fotky, odstranění poznámky, smazání komentáře, smazání zprávy a vyřízení nahlášení. Záznam nejde upravit ani smazat, slouží jako kontrola práce administrátorů.

## 9. Soukromí uživatelů

- **Soukromé zprávy administrátor nečte.** V administraci neexistuje přehled konverzací. Uvidíte jen zprávu, kterou vám účastník konverzace nahlásí, a to bez zbytku konverzace. Do záznamu akcí se u smazané zprávy zapíše jen její autor, ne obsah.
- E-mailové adresy uživatelů vidí jen administrátor v seznamu uživatelů, ostatním cestovatelům se nezobrazují.
- Hesla jsou uložena jako jednosměrný otisk (BCrypt), administrátor je nezná a nemůže je zjistit.
- Rozpočty, balicí seznamy, seznamy přání a trasy uživatelů administrace nezobrazuje.

## 10. Nejčastější dotazy administrátorů

- **Mohu obnovit omylem smazaný účet?** V aplikaci ne – smazání je kvůli ochraně osobních údajů nevratné a odstraní i soubory. Obnova je možná jen ze zálohy databáze a úložiště souborů pořízené před smazáním.
- **Proč nemůžu změnit vlastní roli nebo zablokovat sám sebe?** Je to záměrná pojistka, aby se jediný administrátor omylem nepřipravil o přístup do administrace.
- **Jak zablokuji jiného administrátora?** Nejdřív mu tlačítkem *Odebrat práva* vraťte roli uživatele, potom ho zablokujte.
- **Co vidí zablokovaný uživatel?** Nemůže se přihlásit, aplikace mu oznámí, že je účet zablokovaný. Jeho profil a obsah ostatní nevidí, dokud ho neodblokujete.
- **Uživatel zapomněl heslo, co s tím?** Aplikace neposílá e-maily, takže obnova hesla není k dispozici a administrátor heslo nezná. Uživatel si může založit nový účet; starý můžete na jeho žádost smazat.
- **Co znamená, že mě aplikace odhlásila?** Přihlášení platí 24 hodin. Po vypršení se stačí přihlásit znovu.

## 11. Kontakty a podpora

Tato sekce slouží pro hlášení kritických výpadků, požadavky na obnovu dat ze zálohy nebo konzultaci technických problémů, které nelze vyřešit v administraci.

- E-mail pro technické eskalace: hello@travellog.com
- Horká linka (kritické výpadky): +420 123 456 789
- Kancelář: 123 Explorer Blvd, Prague, Czechia
- Hlavní architekt a vývojář: Radek Fajčík

Při eskalaci problému vždy připojte snímek obrazovky s chybovou hláškou a přesný čas, kdy k chybě došlo, aby bylo možné incident dohledat v záznamech serveru.
