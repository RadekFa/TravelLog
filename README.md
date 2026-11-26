# TravelLog – cestovatelský deník

Webová aplikace pro evidenci navštívených zemí, osobní statistiky, achievementy a správu systému administrátorem.

| Část | Technologie | Návod |
|---|---|---|
| [travel-log/](travel-log/) | React 19, TypeScript, Vite, SCSS | [README frontendu](travel-log/README.md) |
| [travel-log-backend/](travel-log-backend/) | Java 17, Spring Boot 4, Spring Security (JWT), JPA, Flyway | [README backendu](travel-log-backend/README.md) |
| [dokumentace/](dokumentace/) | SRS, SDD, uživatelská a administrátorská příručka | [README dokumentace](dokumentace/README.md) |

## Rychlý start (lokální vývoj)

Předpoklady: Node.js 20+, JDK 17+, běžící MySQL 8.

```bash
# 1. Backend – při prvním spuštění Flyway založí databázi, číselníky i demo data
cd travel-log-backend
./mvnw spring-boot:run        # Windows: mvnw.cmd spring-boot:run

# 2. Frontend (v druhém terminálu)
cd travel-log
npm install
npm run dev
```

Aplikace běží na http://localhost:5173, API na http://localhost:8080, dokumentace API na http://localhost:8080/swagger-ui.html.

Výchozí připojení k databázi a další nastavení jsou popsané v [README backendu](travel-log-backend/README.md#konfigurace).
