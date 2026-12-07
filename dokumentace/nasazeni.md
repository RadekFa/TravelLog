# Nasazení veřejné ukázky (portfolio)

Návod, jak Travel Log zveřejnit jako ukázku: frontend na **Vercelu**, backend jako kontejner na **Renderu**, databáze MySQL na **Aivenu**. Všechny tři služby mají bezplatný plán bez platební karty. Podmínky bezplatných plánů se ale mění, proto je při zakládání účtů ověř.

Všechno potřebné je v repozitáři:

| Soubor | K čemu |
|---|---|
| `Dockerfile`, `.dockerignore` (kořen) | obraz backendu; sestavuje se z kořene, protože backend bere vlajky kvízu z `travel-log/public/flags` |
| `travel-log-backend/src/main/resources/application-prod.properties` | produkční profil (zapnutý v obrazu): vše citlivé jen z proměnných, bez Swaggeru, logy na standardní výstup |
| `travel-log/vercel.json` | přesměrování všech adres na `index.html` (aplikace má vlastní směrování) |
| `travel-log/.env.example` | vzor proměnných frontendu |

## Demo režim

S `DEMO_ENABLED=true` backend sám připraví ukázku (`service/DemoService`):

- Při startu nahraje ukázková data (`db/demo/R__demo_data.sql`): uživatele, cesty, sledování, deník, trasy a přání.
- Ukázkoví uživatelé se nepřihlásí heslem. Otisky hesel ze skriptu se nahradí hodnotou, které žádné heslo nevyhoví. Administrátor z ukázkových dat se smaže.
- Na přihlašovací stránce je tlačítko **Vyzkoušet demo** (frontend s `VITE_DEMO=true`). Přihlásí návštěvníka jako `emma2` bez hesla (`POST /api/users/demo?language=cs`). Účet převezme jazyk zvolený na úvodní stránce.
- Demo účtu nejde změnit heslo ani ho smazat (403). V nastavení je místo toho vysvětlení.
- Každou noc ve 4:00 (Europe/Prague) a při každém startu se demo účet smaže i se vším, co v ukázce vznikl, a ukázková data se nahrají znovu. Účty, které si návštěvníci sami zaregistrují, zůstávají.

Ve vývoji a v testech je demo režim vypnutý. Ukázková data tam nahrává Flyway jako dřív.

## Správce

Produkce nemá ukázkového administrátora. Prvního správce založí backend při startu z proměnných `ADMIN_EMAIL` a `ADMIN_PASSWORD` (`service/AdminBootstrap`), jen pokud účet s tím e-mailem ještě neexistuje. Heslo se pak mění v aplikaci a proměnné ho už nepřepíšou. Použij silné heslo, které jinde nepoužíváš.

## Proměnné prostředí backendu

| Proměnná | Povinná | Hodnota |
|---|---|---|
| `DB_URL` | ano | `jdbc:mysql://HOST:PORT/defaultdb?sslMode=REQUIRED&serverTimezone=UTC` (údaje z Aivenu) |
| `DB_USERNAME`, `DB_PASSWORD` | ano | z Aivenu |
| `JWT_SECRET` | ano | náhodný řetězec, aspoň 32 znaků (např. `openssl rand -base64 48`) |
| `CORS_ALLOWED_ORIGINS` | ano | adresa frontendu, např. `https://travel-log.vercel.app` (víc adres oddělit čárkou) |
| `ADMIN_EMAIL`, `ADMIN_PASSWORD` | doporučeno | první správce |
| `DEMO_ENABLED` | ne | `true` pro veřejnou ukázku |
| `STORAGE_URL_SECRET` | ne | zvláštní klíč pro podpis odkazů na soubory (jinak se použije `JWT_SECRET`) |
| `DB_POOL_SIZE` | ne | počet spojení do databáze (výchozí 5, bezplatné databáze jich mají málo) |

Profil `prod`, úložiště `/app/uploads` a omezení paměti Javy nastavuje už `Dockerfile`. Port bere backend z proměnné `PORT`, kterou nastavuje hosting (výchozí 8080).

## Proměnné frontendu

| Proměnná | Hodnota |
|---|---|
| `VITE_API_URL` | adresa backendu bez lomítka na konci, např. `https://travel-log-backend.onrender.com` |
| `VITE_DEMO` | `true` = tlačítko „Vyzkoušet demo“ |

Proměnné se vkládají do kódu při sestavení. Po změně je proto potřeba frontend znovu sestavit (na Vercelu „Redeploy“).

## Postup

1. **Databáze (Aiven):** založ službu MySQL v bezplatném plánu, region v Evropě. Z přehledu služby opiš host, port, uživatele a heslo. Schéma vytvoří backend sám (Flyway) při prvním startu.
2. **Backend (Render):** New → Web Service → napoj repozitář z GitHubu. Prostředí *Docker*, kořen repozitáře jako kořenová složka, `Dockerfile` z kořene. Health check `/actuator/health`. Doplň proměnné z tabulky výše (`CORS_ALLOWED_ORIGINS` zatím dočasně a po kroku 3 ji oprav). První sestavení trvá několik minut. V logu musí být `Started TravelLogBackendApplication` a s demo režimem `Demo data loaded`.
3. **Frontend (Vercel):** Add New → Project → stejný repozitář, *Root Directory* `travel-log`. Framework Vite se pozná sám (sestavení `npm run build`, výstup `dist`). Doplň `VITE_API_URL` a `VITE_DEMO`.
4. Adresu z Vercelu zapiš na Renderu do `CORS_ALLOWED_ORIGINS` (Render backend restartuje).
5. **Kontrola:** otevři frontend a klikni na **Vyzkoušet demo**. Projdi mapu, cesty, komunitu a zprávy. Přihlas se jako správce a zkontroluj administraci.

## Vyzkoušení na vlastním počítači

Obraz jde sestavit a spustit proti lokální MySQL. V databázi `travel_log_public` se vytvoří schéma i ukázka:

```bash
docker build -t travel-log-backend .
docker run --rm -p 8090:8080 \
  -e DB_URL="jdbc:mysql://host.docker.internal:3306/travel_log_public?createDatabaseIfNotExist=true&serverTimezone=UTC" \
  -e DB_USERNAME=root -e DB_PASSWORD=... \
  -e JWT_SECRET="$(openssl rand -base64 48)" \
  -e CORS_ALLOWED_ORIGINS=http://localhost:5175 \
  -e DEMO_ENABLED=true -e ADMIN_EMAIL=spravce@example.com -e ADMIN_PASSWORD=... \
  travel-log-backend
# frontend proti němu
cd travel-log && VITE_API_URL=http://localhost:8090 VITE_DEMO=true npx vite --port 5175
```

## Omezení bezplatného provozu

- **Uspání:** Render po 15 minutách bez provozu backend uspí. První požadavek ho probouzí přibližně minutu. Tlačítko demo do té doby ukazuje „Připravuji ukázku…“ a při chybě poradí zkusit to znovu.
- **Soubory:** Render smaže disk při každém nasazení i uspání, takže nahrané fotky a obrázky ve zprávách zmizí. Ukázková data žádné soubory nemají a demo účet se při startu obnoví (nezůstanou po něm rozbité odkazy). U zaregistrovaných účtů ale fotky zmizí. Trvalé řešení je úložiště S3 (např. Cloudflare R2 nebo Backblaze B2), nebo server s trvalým diskem (např. Oracle Cloud Always Free, tam jde backend i MySQL spustit v Dockeru).
- **Jedna instance:** zprávy v reálném čase (WebSocket) používají broker v paměti, backend proto musí běžet v jediné instanci.
- **E-mail:** aplikace žádné e-maily neposílá (ani obnovu hesla).
