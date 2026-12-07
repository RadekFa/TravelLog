package cz.upa.travellogbackend.scenario;

import cz.upa.travellogbackend.model.QuizRound;
import cz.upa.travellogbackend.repository.QuizRoundRepository;
import cz.upa.travellogbackend.service.QuizService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import tools.jackson.databind.JsonNode;

import java.nio.charset.StandardCharsets;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/*
modelové scénáře podle zadání práce – každý prochází celou aplikaci od HTTP požadavku po databázi
popis scénářů a jejich vazba na požadavky je v dokumentace/testovani.md
*/
class ModelScenariosTest extends ScenarioTestBase {

    // nejmenší soubor, který úložiště podle signatury rozpozná jako JPEG
    private static final byte[] JPEG = jpeg();

    private static byte[] jpeg() {
        byte[] data = new byte[256];
        byte[] header = {(byte) 0xFF, (byte) 0xD8, (byte) 0xFF, (byte) 0xE0, 0, 0x10, 'J', 'F', 'I', 'F', 0, 1};
        System.arraycopy(header, 0, data, 0, header.length);
        return data;
    }

    @Autowired
    QuizRoundRepository quizRoundRepository;

    // správné odpovědi kola zná jen server; test si je přečte z uloženého kola v databázi
    private List<Integer> correctOptions(long roundId) {
        return QuizService.decode(quizRoundRepository.findById(roundId).orElseThrow().getQuestions()).stream()
                .map(q -> q.options().indexOf(q.isoCode())).toList();
    }

    // odehraje kolo kvízu přes API: prvních `correct` otázek zodpoví správně, zbytek špatně; vrátí poslední odpověď
    private ApiClient.Response playQuiz(Traveler who, String mode, int correct) {
        JsonNode round = api.post("/api/quiz/rounds", who.token(), Map.of("mode", mode, "lang", "cs")).json();
        long roundId = round.get("id").asLong();
        List<Integer> right = correctOptions(roundId);
        ApiClient.Response last = null;
        for (int i = 0; i < round.get("questions").size(); i++) {
            int choice = i < correct ? right.get(i) : (right.get(i) + 1) % 4;
            last = api.post("/api/quiz/rounds/" + roundId + "/answers", who.token(), Map.of("index", i, "option", choice));
            assertEquals(200, last.status(), last.body());
        }
        return last;
    }

    private Map<String, Object> settings(String language, boolean dark, int goal, String visibility) {
        return Map.of("travelGoal", goal, "notificationsEnabled", true, "darkModeEnabled", dark,
                "language", language, "profileVisibility", visibility);
    }

    @Test
    @DisplayName("MS-01 Nový cestovatel zapíše první cestu a získá úspěch i body")
    void ms01_firstTrip() {
        Traveler eva = register("eva");

        // nový uživatel nemá žádná data a začíná na první úrovni
        assertEquals(0, api.get("/api/visits/my-visits", eva.token()).json().size());
        assertEquals(1, api.get("/api/gamification/level", eva.token()).json().get("level").asInt());

        ApiClient.Response added = addTrip(eva, "fr", "2025-05-01", "2025-05-07", "Paříž a Loira");
        assertEquals(200, added.status(), added.body());
        assertTrue(containsCode(added.json().get("newlyUnlocked"), "code", "first_step"), "first trip unlocks first_step");

        JsonNode trips = api.get("/api/visits/my-visits", eva.token()).json();
        assertEquals(1, trips.size());
        assertEquals("fr", trips.get(0).get("country").get("isoCode").asString());
        assertEquals("Paříž a Loira", trips.get(0).get("note").asString());

        assertTrue(isUnlocked(api.get("/api/achievements", eva.token()).json(), "first_step"));

        // 1 stát (100) + 1 kontinent (250) + 1 cesta (25) + 1 úspěch (75)
        JsonNode level = api.get("/api/gamification/level", eva.token()).json();
        assertEquals(450, level.get("xp").asLong());
        assertEquals(3, level.get("level").asInt());
        assertEquals("tourist", level.get("rank").asString());

        // způsob dopravy je nepovinný, neznámá hodnota se odmítne
        ApiClient.Response byTrain = api.post("/api/visits/add", eva.token(), Map.of(
                "countryCode", "at", "arrivalDate", "2025-06-01", "departureDate", "2025-06-03", "note", "", "transportMode", "TRAIN"));
        assertEquals(200, byTrain.status(), byTrain.body());
        assertEquals("TRAIN", byTrain.json().get("visit").get("transportMode").asString());
        assertEquals(400, api.post("/api/visits/add", eva.token(), Map.of(
                "countryCode", "at", "arrivalDate", "2025-06-01", "departureDate", "2025-06-03", "note", "", "transportMode", "ROCKET")).status());
    }

    @Test
    @DisplayName("MS-09 Deník cesty: zápisky po dnech s místem a fotkou, úspěchy a body za deník")
    void ms09_tripDiary() {
        Traveler marek = register("marek");
        Traveler stranger = register("cizi");
        long tripId = addTrip(marek, "pt", "2025-04-01", "2025-04-03", null).json().get("visit").get("id").asLong();
        long photoId = api.upload("/api/visits/" + tripId + "/photos", marek.token(), "files", "tram.jpg", "image/jpeg", JPEG)
                .json().get("photos").get(0).get("id").asLong();
        String entries = "/api/visits/" + tripId + "/entries";

        ApiClient.Response first = api.post(entries, marek.token(), Map.of("entryDate", "2025-04-01", "title", "Lisabon",
                "text", "Tramvaj 28 a pastéis de nata", "mood", "AMAZING", "placeName", "Lisabon",
                "latitude", 38.7223, "longitude", -9.1393, "photoIds", List.of(photoId)));
        assertEquals(200, first.status(), first.body());
        assertTrue(containsCode(first.json().get("newlyUnlocked"), "code", "first_page"));
        JsonNode entry = first.json().get("visit").get("entries").get(0);
        assertEquals("Lisabon", entry.get("placeName").asString());
        assertEquals(entry.get("id").asLong(), first.json().get("visit").get("photos").get(0).get("entryId").asLong());

        // datum mimo termín cesty, prázdný zápisek a neúplné souřadnice se odmítnou
        assertEquals(400, api.post(entries, marek.token(), Map.of("entryDate", "2025-04-05", "text", "Po cestě")).status());
        assertEquals(400, api.post(entries, marek.token(), Map.of("entryDate", "2025-04-02", "title", " ")).status());
        assertEquals(400, api.post(entries, marek.token(), Map.of("entryDate", "2025-04-02", "text", "Sintra", "latitude", 38.8)).status());
        // cizí fotku ani cizí cestu připojit nelze
        assertEquals(404, api.post(entries, marek.token(), Map.of("entryDate", "2025-04-02", "text", "x", "photoIds", List.of(999999))).status());
        int foreign = api.post(entries, stranger.token(), Map.of("entryDate", "2025-04-02", "text", "Cizí zápisek")).status();
        assertTrue(foreign == 403 || foreign == 404, "foreign entry must be refused, was " + foreign);

        api.post(entries, marek.token(), Map.of("entryDate", "2025-04-02", "text", "Palác Pena", "placeName", "Sintra",
                "latitude", 38.7876, "longitude", -9.3905));
        // stejné město jinak napsané se nepočítá dvakrát; třetí den dokončí deník celé cesty
        ApiClient.Response third = api.post(entries, marek.token(), Map.of("entryDate", "2025-04-03", "mood", "TIRED",
                "text", "Zpátky v Lisabonu", "placeName", "lisabon", "latitude", 38.7223, "longitude", -9.1393));
        assertEquals(200, third.status(), third.body());
        assertTrue(containsCode(third.json().get("newlyUnlocked"), "code", "day_by_day"));

        JsonNode level = api.get("/api/gamification/level", marek.token()).json();
        assertEquals(3, level.get("breakdown").get("entries").asLong());
        assertEquals(2, level.get("breakdown").get("cities").asLong());
        // stát 100 + kontinent 250 + cesta 25 + fotka 5 + 3 zápisky 30 + 2 města 40 + 3 úspěchy 225
        assertEquals(675, level.get("xp").asLong());

        // zkrácení cesty by vyřadilo zápisek z termínu, proto se odmítne
        assertEquals(400, api.put("/api/visits/" + tripId, marek.token(),
                Map.of("countryCode", "pt", "arrivalDate", "2025-04-02", "departureDate", "2025-04-03", "note", "")).status());

        // smazáním zápisku fotka zůstane v galerii a deník přestane být kompletní
        ApiClient.Response deleted = api.delete(entries + "/" + entry.get("id").asLong(), marek.token());
        assertEquals(200, deleted.status(), deleted.body());
        assertEquals(2, deleted.json().get("entries").size());
        assertTrue(deleted.json().get("photos").get(0).get("entryId").isNull());
        assertFalse(isUnlocked(api.get("/api/achievements", marek.token()).json(), "day_by_day"));
    }

    @Test
    @DisplayName("MS-10 Seznam přání: přidání států, splněný sen po cestě, úspěchy a body")
    void ms10_wishlist() {
        Traveler iva = register("iva");
        String today = LocalDate.now().toString();
        String nextWeek = LocalDate.now().plusDays(7).toString();

        // pět států na seznamu odemkne úspěch Snílek; opakované přidání nic nezdvojí
        for (String code : List.of("jp", "pe", "is", "nz", "ca")) {
            assertEquals(200, api.put("/api/wishlist/" + code, iva.token(), Map.of()).status());
        }
        ApiClient.Response again = api.put("/api/wishlist/JP", iva.token(), Map.of());
        assertEquals(5, again.json().get("items").size());
        assertTrue(isUnlocked(api.get("/api/achievements", iva.token()).json(), "dreamer"));
        assertEquals(404, api.put("/api/wishlist/xx", iva.token(), Map.of()).status());

        // cesta do Japonska po přidání na seznam splní sen
        ApiClient.Response trip = addTrip(iva, "jp", today, nextWeek, "Splněný sen");
        assertTrue(containsCode(trip.json().get("newlyUnlocked"), "code", "dream_come_true"));
        JsonNode items = api.get("/api/wishlist", iva.token()).json();
        for (JsonNode item : items) {
            boolean japan = "jp".equals(item.get("countryCode").asString());
            assertEquals(japan, !item.get("fulfilledOn").isNull(), "only Japan is fulfilled: " + item);
        }
        JsonNode level = api.get("/api/gamification/level", iva.token()).json();
        assertEquals(1, level.get("breakdown").get("dreams").asLong());

        // cesta do státu ze seznamu s příjezdem před přidáním sen nesplní
        addTrip(iva, "pe", "2020-01-01", "2020-01-10", null);
        assertEquals(1, api.get("/api/gamification/level", iva.token()).json().get("breakdown").get("dreams").asLong());

        // naplánovaná cesta (příjezd v budoucnu) se do států, bodů ani snů nepočítá, dokud nezačne
        long before = api.get("/api/gamification/level", iva.token()).json().get("xp").asLong();
        String later = LocalDate.now().plusMonths(2).toString();
        ApiClient.Response planned = addTrip(iva, "is", later, LocalDate.now().plusMonths(2).plusDays(5).toString(), null);
        assertEquals(200, planned.status(), planned.body());
        assertEquals(0, planned.json().get("newlyUnlocked").size());
        JsonNode afterPlan = api.get("/api/gamification/level", iva.token()).json();
        assertEquals(before, afterPlan.get("xp").asLong());
        assertEquals(2, afterPlan.get("breakdown").get("countries").asLong());
        for (JsonNode item : api.get("/api/wishlist", iva.token()).json()) {
            if ("is".equals(item.get("countryCode").asString())) assertTrue(item.get("fulfilledOn").isNull());
        }

        // odebráním státu ze seznamu klesne pod pět a Snílek se odebere
        ApiClient.Response removed = api.delete("/api/wishlist/ca", iva.token());
        assertEquals(200, removed.status());
        assertEquals(4, removed.json().size());
        assertFalse(isUnlocked(api.get("/api/achievements", iva.token()).json(), "dreamer"));
        assertEquals(401, api.get("/api/wishlist", null).status());
    }

    @Test
    @DisplayName("MS-11 Reakce na cesty: lajky a komentáře přátel, upozornění ve feedu a soukromí")
    void ms11_tripReactions() {
        Traveler ema = register("ema");
        Traveler ota = register("ota");
        Traveler cizi = register("cizi");
        long tripId = addTrip(ema, "no", "2025-06-01", "2025-06-08", "Fjordy").json().get("visit").get("id").asLong();
        befriend(ota, ema);
        String trip = "/api/trips/" + tripId;

        // přítel lajkuje (opakovaně se nezdvojí) a komentuje
        assertEquals(200, api.put(trip + "/like", ota.token(), Map.of()).status());
        JsonNode liked = api.put(trip + "/like", ota.token(), Map.of()).json();
        assertEquals(1, liked.get("likes").asLong());
        assertTrue(liked.get("likedByMe").asBoolean());
        JsonNode commented = api.post(trip + "/comments", ota.token(), Map.of("text", "Nádherné fotky!")).json();
        long otaComment = commented.get("comments").get(0).get("id").asLong();
        assertTrue(commented.get("comments").get(0).get("canDelete").asBoolean());
        assertEquals(400, api.post(trip + "/comments", ota.token(), Map.of("text", " ")).status());

        // vlastník svou cestu nelajkuje, ale odpovídá; ve feedu vidí reakce přítele
        assertEquals(400, api.put(trip + "/like", ema.token(), Map.of()).status());
        api.post(trip + "/comments", ema.token(), Map.of("text", "Díky, příště pojedeme spolu"));
        // reakce přítele dostane vlastník cesty jako upozornění (ne v přehledu Aktivita)
        JsonNode emaNotifications = api.get("/api/notifications", ema.token()).json().get("items");
        assertTrue(containsCode(emaNotifications, "type", "TRIP_LIKE"));
        assertTrue(containsCode(emaNotifications, "text", "Nádherné fotky!"));
        assertFalse(containsCode(api.get("/api/friends/feed", ema.token()).json(), "type", "LIKE"));
        // feed přítele nese počty reakcí u cesty a náhled příspěvku (cesta, lajkující, poslední komentáře)
        for (JsonNode item : api.get("/api/friends/feed", ota.token()).json()) {
            if ("TRIP".equals(item.get("type").asString())) {
                assertEquals(1, item.get("likes").asLong());
                assertEquals(2, item.get("comments").asLong());
                assertTrue(item.get("likedByMe").asBoolean());
                assertEquals("Fjordy", item.get("trip").get("note").asString());
                assertTrue(item.get("trip").get("budgetAmount").isNull());
                assertEquals(ota.username(), item.get("likers").get(0).get("username").asString());
                JsonNode latest = item.get("latestComments");
                assertEquals(2, latest.size());
                assertEquals("Nádherné fotky!", latest.get(0).get("text").asString());
                assertEquals(ota.username(), latest.get(0).get("author").get("username").asString());
                assertEquals("Díky, příště pojedeme spolu", latest.get(1).get("text").asString());
            }
        }

        // cizí uživatel cestu přítele s výchozím soukromím nevidí, nemůže reagovat ani mazat
        assertEquals(403, api.get(trip + "/reactions", cizi.token()).status());
        assertEquals(403, api.put(trip + "/like", cizi.token(), Map.of()).status());
        long emaComment = api.get(trip + "/reactions", ema.token()).json().get("comments").get(1).get("id").asLong();
        assertEquals(403, api.delete(trip + "/comments/" + emaComment, ota.token()).status());

        // vlastník smaže komentář přítele, přítel zruší lajk
        assertEquals(1, api.delete(trip + "/comments/" + otaComment, ema.token()).json().get("comments").size());
        assertEquals(0, api.delete(trip + "/like", ota.token()).json().get("likes").asLong());
    }

    @Test
    @DisplayName("MS-12 Rozpočet cesty: plánovaná částka, výdaje v různých měnách a soukromí financí")
    void ms12_tripBudget() {
        Traveler lea = register("lea");
        Traveler kamarad = register("kamarad");
        long tripId = addTrip(lea, "it", "2025-09-01", "2025-09-07", null).json().get("visit").get("id").asLong();
        String visit = "/api/visits/" + tripId;

        JsonNode budget = api.put(visit + "/budget", lea.token(), Map.of("amount", 20000, "currency", "CZK")).json();
        assertEquals(20000, budget.get("budgetAmount").asInt());
        assertEquals("CZK", budget.get("budgetCurrency").asString());
        // částka bez měny, neplatná měna a záporná částka se odmítnou
        assertEquals(400, api.put(visit + "/budget", lea.token(), Map.of("amount", 100)).status());
        assertEquals(400, api.post(visit + "/expenses", lea.token(), Map.of("category", "FOOD", "amount", 12, "currency", "euro")).status());
        assertEquals(400, api.post(visit + "/expenses", lea.token(), Map.of("category", "FOOD", "amount", -5, "currency", "EUR")).status());
        assertEquals(400, api.post(visit + "/expenses", lea.token(), Map.of("category", "CASINO", "amount", 5, "currency", "EUR")).status());

        ApiClient.Response pizza = api.post(visit + "/expenses", lea.token(), Map.of("category", "FOOD", "amount", 24.5, "currency", "EUR", "note", "Pizza v Neapoli"));
        assertEquals(200, pizza.status(), pizza.body());
        api.post(visit + "/expenses", lea.token(), Map.of("category", "TRANSPORT", "amount", 3200, "currency", "CZK"));
        JsonNode expenses = api.get("/api/visits/my-visits", lea.token()).json().get(0).get("expenses");
        assertEquals(2, expenses.size());
        assertEquals("Pizza v Neapoli", expenses.get(0).get("note").asString());
        assertEquals(24.5, expenses.get(0).get("amount").asDouble());

        // cizí uživatel výdaj nepřidá ani nesmaže
        int foreign = api.post(visit + "/expenses", kamarad.token(), Map.of("category", "FOOD", "amount", 1, "currency", "EUR")).status();
        assertTrue(foreign == 403 || foreign == 404, "foreign expense must be refused, was " + foreign);
        // finance se na veřejném profilu neukazují
        api.put("/api/settings/update", lea.token(), settings("cs", false, 20, "PUBLIC"));
        JsonNode publicTrip = api.get("/api/profiles/" + lea.id(), kamarad.token()).json().get("trips").get(0);
        assertTrue(publicTrip.get("budgetAmount").isNull());
        assertEquals(0, publicTrip.get("expenses").size());

        long pizzaId = expenses.get(0).get("id").asLong();
        assertEquals(1, api.delete(visit + "/expenses/" + pizzaId, lea.token()).json().get("expenses").size());
        // zrušení rozpočtu
        assertTrue(api.put(visit + "/budget", lea.token(), new java.util.HashMap<String, Object>()).json().get("budgetAmount").isNull());
    }

    @Test
    @DisplayName("MS-13 Balicí seznam: návrh ze šablony bez duplicit, vlastní položky, sbalení a úspěch")
    void ms13_packingList() {
        Traveler ivo = register("ivo");
        long tripId = addTrip(ivo, "es", LocalDate.now().plusDays(10).toString(), LocalDate.now().plusDays(17).toString(), null)
                .json().get("visit").get("id").asLong();
        String packing = "/api/visits/" + tripId + "/packing";

        List<Map<String, Object>> template = List.of(
                Map.of("category", "DOCUMENTS", "code", "id_card"), Map.of("category", "TOILETRIES", "code", "toothbrush"),
                Map.of("category", "CLOTHES", "code", "swimsuit"), Map.of("category", "HEALTH", "code", "sunscreen"));
        assertEquals(4, api.post(packing, ivo.token(), Map.of("items", template)).json().get("packing").size());
        // opakovaný návrh nic nezdvojí, vlastní položka se přidá
        JsonNode list = api.post(packing, ivo.token(), Map.of("items", List.of(
                Map.of("category", "DOCUMENTS", "code", "id_card"), Map.of("category", "OTHER", "label", "Šnorchl")))).json().get("packing");
        assertEquals(5, list.size());
        assertEquals("Šnorchl", list.get(4).get("label").asString());
        // položka bez textu i s kódem a textem zároveň se odmítne
        assertEquals(400, api.post(packing, ivo.token(), Map.of("items", List.of(Map.of("category", "OTHER", "label", " ")))).status());
        assertEquals(400, api.post(packing, ivo.token(), Map.of("items", List.of(Map.of("category", "OTHER", "code", "towel", "label", "Ručník")))).status());

        // po sbalení všech pěti položek přibude úspěch
        ApiClient.Response last = null;
        for (JsonNode item : list) last = api.put(packing + "/" + item.get("id").asLong(), ivo.token(), Map.of("packed", true));
        assertNotNull(last);
        assertTrue(containsCode(last.json().get("newlyUnlocked"), "code", "ready_to_go"));
        // odebráním položky zůstane seznam pod limitem pěti a úspěch zmizí
        assertEquals(4, api.delete(packing + "/" + list.get(4).get("id").asLong(), ivo.token()).json().get("packing").size());
        assertFalse(isUnlocked(api.get("/api/achievements", ivo.token()).json(), "ready_to_go"));
    }

    @Test
    @DisplayName("MS-14 Kvíz a výzvy: kola řízená serverem, úspěchy, týdenní výzva splněná z aktivity a body")
    void ms14_quizAndChallenges() {
        Traveler zoe = register("zoe");
        Traveler ota = register("ota");
        // kolo sestaví server: 10 různých států, každá otázka se čtyřmi možnostmi a limitem 15 s
        ApiClient.Response started = api.post("/api/quiz/rounds", zoe.token(), Map.of("mode", "FLAGS"));
        assertEquals(200, started.status(), started.body());
        JsonNode round = started.json();
        JsonNode questions = round.get("questions");
        assertEquals(10, questions.size());
        assertEquals(15, round.get("secondsPerQuestion").asInt());
        assertEquals(4, questions.get(0).get("options").size());
        assertEquals(400, api.post("/api/quiz/rounds", zoe.token(), Map.of("mode", "HISTORY")).status());
        long roundId = round.get("id").asLong();
        String answers = "/api/quiz/rounds/" + roundId + "/answers";
        List<Integer> right = correctOptions(roundId);
        List<QuizService.Asked> asked = QuizService.decode(quizRoundRepository.findById(roundId).orElseThrow().getQuestions());

        // otázka správnou odpověď neprozradí: u vlajky chybí stát úplně, obrázek vydá server bez názvu
        assertTrue(questions.get(0).get("prompt").isNull());
        assertFalse(questions.get(0).has("isoCode"), "otázka nemá pole se správnou odpovědí");
        ApiClient.Response flag = api.get("/api/quiz/rounds/" + roundId + "/flags/0", zoe.token());
        assertEquals(200, flag.status());
        assertTrue(flag.body().contains("<svg"));
        assertFalse(flag.body().contains("Flag of"));
        assertEquals(404, api.get("/api/quiz/rounds/" + roundId + "/flags/0", ota.token()).status());
        assertEquals(404, api.get("/api/quiz/rounds/" + roundId + "/flags/10", zoe.token()).status());

        // cizí kolo neexistuje; odpovídá se jen na aktuální otázku, popořadě a každou jen jednou
        assertEquals(404, api.post(answers, ota.token(), Map.of("index", 0, "option", 0)).status());
        assertEquals(400, api.post(answers, zoe.token(), Map.of("index", 1, "option", 0)).status());
        assertEquals(400, api.post(answers, zoe.token(), Map.of("index", 0, "option", 4)).status());
        JsonNode first = api.post(answers, zoe.token(), Map.of("index", 0, "option", right.get(0))).json();
        assertTrue(first.get("correct").asBoolean());
        assertEquals(right.get(0), first.get("correctOption").asInt());
        assertEquals(asked.get(0).isoCode(), first.get("answer").asString(), "stát se hráč dozví až po odpovědi");
        assertEquals(1, first.get("score").asInt());
        assertFalse(first.get("finished").asBoolean());
        assertEquals(400, api.post(answers, zoe.token(), Map.of("index", 0, "option", right.get(0))).status());

        // po vypršení limitu se ani správná volba nezapočítá (začátek otázky se posune přímo v databázi)
        QuizRound stored = quizRoundRepository.findById(roundId).orElseThrow();
        stored.setQuestionStartedAt(LocalDateTime.now().minusSeconds(30));
        quizRoundRepository.save(stored);
        JsonNode late = api.post(answers, zoe.token(), Map.of("index", 1, "option", right.get(1))).json();
        assertFalse(late.get("correct").asBoolean());
        assertTrue(late.get("timedOut").asBoolean());
        assertEquals(right.get(1), late.get("correctOption").asInt());
        assertEquals(1, late.get("score").asInt());

        // nové kolo zahodí nedohrané; nedohrané kolo se do statistik nepočítá
        ApiClient.Response perfect = playQuiz(zoe, "CAPITALS", 10);
        assertEquals(404, api.post(answers, zoe.token(), Map.of("index", 2, "option", 0)).status());
        assertTrue(perfect.json().get("finished").asBoolean());
        assertEquals(10, perfect.json().get("score").asInt());
        assertEquals(1, perfect.json().get("stats").get("rounds").asLong());
        assertTrue(containsCode(perfect.json().get("newlyUnlocked"), "code", "quiz_rookie"));
        assertTrue(containsCode(perfect.json().get("newlyUnlocked"), "code", "flawless"));
        playQuiz(zoe, "MIXED", 6);
        JsonNode stats = api.get("/api/quiz/stats", zoe.token()).json();
        assertEquals(2, stats.get("rounds").asLong());
        assertEquals(16, stats.get("totalCorrect").asLong());
        assertEquals(100, stats.get("bestPercent").asInt());

        // přehled výzev: 3 týdenní a 2 měsíční; výzvy splněné aktivitou tohoto týdne se uloží a přinesou body
        JsonNode overview = api.get("/api/challenges", zoe.token()).json();
        assertEquals(3, overview.get("weekly").size());
        assertEquals(2, overview.get("monthly").size());
        long completed = 0;
        for (JsonNode item : overview.get("weekly")) {
            if (item.get("completed").asBoolean()) completed++;
            assertTrue(item.get("progress").asLong() <= item.get("target").asLong());
        }
        assertEquals(completed, overview.get("newlyCompleted").size());
        assertEquals(completed, overview.get("completedTotal").asLong());
        // opakované načtení už nic nového neuloží
        assertEquals(0, api.get("/api/challenges", zoe.token()).json().get("newlyCompleted").size());
        assertEquals(completed, api.get("/api/gamification/level", zoe.token()).json().get("breakdown").get("challenges").asLong());
    }

    @Test
    @DisplayName("MS-15 Sdílení aktivity: přehled jen přátel nebo všech, sdílení se všemi jen s veřejným profilem")
    void ms15_activityAudience() {
        Traveler tom = register("tom");
        Traveler pavla = register("pavla");
        Traveler cestovatel = register("cestovatel");
        befriend(pavla, tom);
        addTrip(pavla, "it", "2025-05-01", "2025-05-07", "Toskánsko");
        addTrip(cestovatel, "pt", "2025-06-01", "2025-06-09", "Lisabon");

        // výchozí: aktivita jen přátelům; cizí cestovatel není ani v přehledu „Vše“
        JsonNode defaults = api.get("/api/settings", cestovatel.token()).json();
        assertEquals("FOLLOWERS", defaults.get("activityAudience").asString());
        assertTrue(containsCode(api.get("/api/friends/feed", tom.token()).json(), "countryCode", "it"));
        assertFalse(containsCode(api.get("/api/friends/feed?scope=ALL", tom.token()).json(), "countryCode", "pt"));

        // sdílení se všemi bez veřejného profilu se neprojeví (cestu by nešlo otevřít)
        Map<String, Object> everyoneFriendsProfile = new java.util.HashMap<>(settings("cs", false, 20, "FOLLOWERS"));
        everyoneFriendsProfile.put("activityAudience", "EVERYONE");
        JsonNode saved = api.put("/api/settings/update", cestovatel.token(), everyoneFriendsProfile).json();
        assertEquals("EVERYONE", saved.get("activityAudience").asString());
        assertFalse(containsCode(api.get("/api/friends/feed?scope=ALL", tom.token()).json(), "countryCode", "pt"));

        // s veřejným profilem se cesta ukáže v přehledu „Vše“, ale ne v přehledu přátel; cestu jde otevřít
        everyoneFriendsProfile.put("profileVisibility", "PUBLIC");
        api.put("/api/settings/update", cestovatel.token(), everyoneFriendsProfile);
        JsonNode all = api.get("/api/friends/feed?scope=ALL", tom.token()).json();
        assertTrue(containsCode(all, "countryCode", "pt"));
        assertTrue(containsCode(all, "countryCode", "it"));
        assertFalse(containsCode(api.get("/api/friends/feed?scope=FOLLOWING", tom.token()).json(), "countryCode", "pt"));
        long publicTrip = 0;
        for (JsonNode item : all) {
            if ("pt".equals(item.get("countryCode").asString())) publicTrip = item.get("tripId").asLong();
        }
        assertEquals(200, api.get("/api/trips/" + publicTrip + "/reactions", tom.token()).status());
        // vlastní aktivita se v přehledu neopakuje, neplatný rozsah se odmítne
        assertFalse(containsCode(api.get("/api/friends/feed?scope=ALL", cestovatel.token()).json(), "countryCode", "pt"));
        assertEquals(400, api.get("/api/friends/feed?scope=WORLD", tom.token()).status());
        // nastavení bez sdílení aktivity ho nezmění
        api.put("/api/settings/update", cestovatel.token(), settings("cs", false, 20, "PUBLIC"));
        assertEquals("EVERYONE", api.get("/api/settings", cestovatel.token()).json().get("activityAudience").asString());

        // „jen mně“: aktivitu nevidí ani přátelé, profil s cestou ale zůstává přístupný
        Map<String, Object> onlyMe = new java.util.HashMap<>(settings("cs", false, 20, "FOLLOWERS"));
        onlyMe.put("activityAudience", "ONLY_ME");
        assertEquals(200, api.put("/api/settings/update", pavla.token(), onlyMe).status());
        assertFalse(containsCode(api.get("/api/friends/feed", tom.token()).json(), "countryCode", "it"));
        assertFalse(containsCode(api.get("/api/friends/feed?scope=ALL", tom.token()).json(), "countryCode", "it"));
        assertTrue(api.get("/api/profiles/" + pavla.id(), tom.token()).json().get("visible").asBoolean());

        // přehled se načítá po stránkách: 20 nejnovějších, další stránka naváže kurzorem before bez opakování
        List<String> more = List.of("at", "be", "ch", "de", "dk", "ee", "fi", "gr", "hr", "hu", "ie",
                "is", "lt", "lu", "lv", "mt", "nl", "no", "pl", "ro", "se", "si");
        for (int i = 0; i < more.size(); i++) {
            LocalDate from = LocalDate.of(2023, 1, 1).plusDays(i * 10L);
            assertEquals(200, addTrip(cestovatel, more.get(i), from.toString(), from.plusDays(2).toString(), null).status());
        }
        JsonNode first = api.get("/api/friends/feed?scope=ALL", tom.token()).json();
        assertEquals(20, first.size());
        JsonNode second = api.get("/api/friends/feed?scope=ALL&before=" + first.get(19).get("date").asString(), tom.token()).json();
        assertEquals(3, second.size());
        java.util.Set<Long> seen = new java.util.HashSet<>();
        for (JsonNode item : first) seen.add(item.get("tripId").asLong());
        for (JsonNode item : second) assertTrue(seen.add(item.get("tripId").asLong()), "pages do not overlap");
        assertTrue(second.get(0).get("date").asString().compareTo(first.get(19).get("date").asString()) < 0);
        assertEquals(0, api.get("/api/friends/feed?scope=ALL&before=" + second.get(2).get("date").asString(), tom.token()).json().size());
        JsonNode mine = api.get("/api/friends/feed/mine", cestovatel.token()).json().get("items");
        assertEquals(20, mine.size());
        assertEquals(3, api.get("/api/friends/feed/mine?before=" + mine.get(19).get("date").asString(), cestovatel.token())
                .json().get("items").size());
        assertEquals(400, api.get("/api/friends/feed?before=vcera", tom.token()).status());
    }

    @Test
    @DisplayName("MS-16 Blokování a úprava komentářů: zablokovaný nevidí profil ani cesty, přátelství se zruší; komentář upraví jen autor")
    void ms16_blockingAndCommentEdits() {
        Traveler ada = register("ada");
        Traveler bob = register("bob");
        befriend(bob, ada);
        api.put("/api/settings/update", ada.token(), settings("cs", false, 20, "PUBLIC"));
        long tripId = addTrip(ada, "es", "2025-04-01", "2025-04-06", "Andalusie").json().get("visit").get("id").asLong();
        String trip = "/api/trips/" + tripId;

        // komentář upraví jen jeho autor; upravený komentář je označený
        JsonNode comment = api.post(trip + "/comments", bob.token(), Map.of("text", "Krása")).json().get("comments").get(0);
        long commentId = comment.get("id").asLong();
        assertTrue(comment.get("canEdit").asBoolean());
        assertFalse(comment.get("edited").asBoolean());
        JsonNode edited = api.put(trip + "/comments/" + commentId, bob.token(), Map.of("text", " Krása! ")).json().get("comments").get(0);
        assertEquals("Krása!", edited.get("text").asString());
        assertTrue(edited.get("edited").asBoolean());
        assertEquals(403, api.put(trip + "/comments/" + commentId, ada.token(), Map.of("text", "Přepsáno")).status());
        assertEquals(400, api.put(trip + "/comments/" + commentId, bob.token(), Map.of("text", " ")).status());
        JsonNode ownerView = api.get(trip + "/reactions", ada.token()).json().get("comments").get(0);
        assertFalse(ownerView.get("canEdit").asBoolean());
        assertTrue(ownerView.get("canDelete").asBoolean());
        // náhled v přehledu nese id a příznaky komentáře
        for (JsonNode item : api.get("/api/friends/feed", bob.token()).json()) {
            if ("TRIP".equals(item.get("type").asString())) {
                JsonNode preview = item.get("latestComments").get(0);
                assertEquals(commentId, preview.get("id").asLong());
                assertTrue(preview.get("edited").asBoolean());
                assertTrue(preview.get("canEdit").asBoolean());
            }
        }

        // odpovědi tvoří vlákno do jedné úrovně, komentáře jdou lajkovat (vlastní ne)
        api.post(trip + "/comments", ada.token(), Map.of("text", "Díky!", "parentId", commentId));
        JsonNode thread = api.post(trip + "/comments", bob.token(), Map.of("text", "Rádo se stalo",
                "parentId", api.get(trip + "/reactions", bob.token()).json().get("comments").get(1).get("id").asLong())).json().get("comments");
        assertEquals(3, thread.size());
        assertTrue(thread.get(0).get("parentId").isNull());
        assertEquals(commentId, thread.get(1).get("parentId").asLong());
        assertEquals(commentId, thread.get(2).get("parentId").asLong(), "reply to a reply belongs to the same top-level comment");
        assertEquals(ada.username(), thread.get(2).get("replyTo").asString(), "reply to a reply is addressed to its author");
        JsonNode liked = api.put(trip + "/comments/" + commentId + "/like", ada.token(), Map.of()).json().get("comments").get(0);
        assertEquals(1, liked.get("likes").asLong());
        assertTrue(liked.get("likedByMe").asBoolean());
        assertEquals(400, api.put(trip + "/comments/" + commentId + "/like", bob.token(), Map.of()).status());
        for (JsonNode item : api.get("/api/friends/feed", bob.token()).json()) {
            if ("TRIP".equals(item.get("type").asString())) {
                assertEquals(1, item.get("latestComments").size(), "replies are not part of the preview");
                assertEquals(2, item.get("latestComments").get(0).get("replies").asLong());
                assertEquals(1, item.get("latestComments").get(0).get("likes").asLong());
                assertEquals(3, item.get("comments").asLong());
            }
        }
        assertEquals(0, api.delete(trip + "/comments/" + commentId + "/like", ada.token()).json().get("comments").get(0).get("likes").asLong());

        // zablokování zruší přátelství a navzájem skryje profil, cesty, reakce i hledání
        JsonNode blocked = api.put("/api/blocks/" + bob.id(), ada.token(), Map.of()).json();
        assertEquals("BLOCKED", blocked.get("relation").asString());
        assertEquals(0, api.get("/api/friends", ada.token()).json().size());
        assertFalse(api.get("/api/profiles/" + ada.id(), bob.token()).json().get("visible").asBoolean());
        assertEquals(403, api.get(trip + "/reactions", bob.token()).status());
        assertEquals(403, api.put(trip + "/like", bob.token(), Map.of()).status());
        assertEquals(400, api.post("/api/follows/" + ada.id(), bob.token(), "{}").status());
        assertEquals(1, api.get(trip + "/reactions", ada.token()).json().get("comments").size(), "only ada's own reply stays visible");
        assertEquals(0, api.get("/api/profiles/search?q=" + ada.username(), bob.token()).json().size());
        assertFalse(containsCode(api.get("/api/friends/feed?scope=ALL", bob.token()).json(), "countryCode", "es"));
        assertEquals(400, api.put("/api/blocks/" + ada.id(), ada.token(), Map.of()).status());

        // seznam zablokovaných a odblokování (přátelství se samo neobnoví)
        assertEquals(bob.username(), api.get("/api/blocks", ada.token()).json().get(0).get("username").asString());
        assertEquals("NONE", api.delete("/api/blocks/" + bob.id(), ada.token()).json().get("relation").asString());
        assertEquals(3, api.get(trip + "/reactions", ada.token()).json().get("comments").size());
        assertTrue(api.get("/api/profiles/" + ada.id(), bob.token()).json().get("visible").asBoolean());
        // smazání komentáře odstraní i odpovědi
        assertEquals(0, api.delete(trip + "/comments/" + commentId, bob.token()).json().get("comments").size());
    }

    @Test
    @DisplayName("MS-17 Upozornění: reakce na cesty a komentáře, žádosti o sledování, počet nepřečtených a jejich přečtení")
    void ms17_notifications() {
        Traveler eva = register("eva");
        Traveler filip = register("filip");
        Traveler gita = register("gita");
        // žádost o sledování soukromého účtu a její schválení
        assertEquals("REQUESTED", api.post("/api/follows/" + eva.id(), filip.token(), "{}").json().get("relation").asString());
        JsonNode evaStart = api.get("/api/notifications", eva.token()).json();
        assertEquals("FOLLOW_REQUEST", evaStart.get("items").get(0).get("type").asString());
        api.post("/api/follows/requests/" + filip.id() + "/approve", eva.token(), "{}");
        assertEquals("FOLLOW_ACCEPTED", api.get("/api/notifications", filip.token()).json().get("items").get(0).get("type").asString());
        api.put("/api/settings/update", eva.token(), settings("cs", false, 20, "PUBLIC"));

        // reakce na cestu a komentáře; přečtení vynuluje počet, nová reakce ho zase zvýší
        long tripId = addTrip(eva, "hr", "2025-07-01", "2025-07-08", "Jadran").json().get("visit").get("id").asLong();
        String trip = "/api/trips/" + tripId;
        assertEquals(204, api.post("/api/notifications/seen", eva.token(), "{}").status());
        assertEquals(0, api.get("/api/notifications", eva.token()).json().get("unread").asLong());
        api.put(trip + "/like", filip.token(), Map.of());
        long gitaComment = api.post(trip + "/comments", gita.token(), Map.of("text", "Kde jste spali?")).json().get("comments").get(0).get("id").asLong();
        long evaReply = api.post(trip + "/comments", eva.token(), Map.of("text", "V kempu u moře", "parentId", gitaComment))
                .json().get("comments").get(1).get("id").asLong();
        api.post(trip + "/comments", gita.token(), Map.of("text", "Díky!", "parentId", evaReply));
        api.put(trip + "/comments/" + evaReply + "/like", gita.token(), Map.of());

        JsonNode eva2 = api.get("/api/notifications", eva.token()).json();
        assertEquals(4, eva2.get("unread").asLong());
        List<String> types = new java.util.ArrayList<>();
        eva2.get("items").forEach(n -> { if (n.get("unread").asBoolean()) types.add(n.get("type").asString()); });
        assertEquals(List.of("COMMENT_LIKE", "COMMENT_REPLY", "TRIP_COMMENT", "TRIP_LIKE"), types);
        // gita dostane upozornění na odpověď na svůj komentář
        assertTrue(containsCode(api.get("/api/notifications", gita.token()).json().get("items"), "type", "COMMENT_REPLY"));
        api.post("/api/notifications/seen", eva.token(), "{}");
        assertEquals(0, api.get("/api/notifications", eva.token()).json().get("unread").asLong());

        // zablokovaný uživatel z upozornění zmizí
        api.put("/api/blocks/" + gita.id(), eva.token(), Map.of());
        assertFalse(containsCode(api.get("/api/notifications", eva.token()).json().get("items"), "text", "Kde jste spali?"));
        assertEquals(401, api.get("/api/notifications", null).status());
    }

    @Test
    @DisplayName("MS-18 Sdílení úspěchu: do Aktivity jen sdílené úspěchy s popiskem, sdílení jde upravit a zrušit")
    void ms18_achievementSharing() {
        Traveler hana = register("hana");
        Traveler ivo = register("ivo");
        befriend(ivo, hana);
        addTrip(hana, "pl", "2025-03-01", "2025-03-03", null);

        // získaný úspěch se sám do Aktivity nedostane
        assertTrue(isUnlocked(api.get("/api/achievements", hana.token()).json(), "first_step"));
        assertFalse(containsCode(api.get("/api/friends/feed", ivo.token()).json(), "type", "ACHIEVEMENT"));

        // sdílení s popiskem; nezískaný úspěch sdílet nejde, příliš dlouhý popisek se odmítne
        JsonNode shared = api.put("/api/achievements/first_step/share", hana.token(), Map.of("note", " Konečně! ")).json();
        for (JsonNode a : shared) {
            if ("first_step".equals(a.get("code").asString())) {
                assertFalse(a.get("sharedAt").isNull());
                assertEquals("Konečně!", a.get("shareNote").asString());
            }
        }
        assertEquals(400, api.put("/api/achievements/globetrotter/share", hana.token(), Map.of()).status());
        assertEquals(400, api.put("/api/achievements/first_step/share", hana.token(), Map.of("note", "x".repeat(281))).status());
        JsonNode feed = api.get("/api/friends/feed", ivo.token()).json();
        assertTrue(containsCode(feed, "achievementCode", "first_step"));
        assertTrue(containsCode(feed, "note", "Konečně!"));

        // moje aktivita: vlastní cesta i sdílený úspěch, komu se zobrazuje a počet sledujících
        JsonNode mine = api.get("/api/friends/feed/mine", hana.token()).json();
        assertEquals("FOLLOWERS", mine.get("audience").asString());
        assertEquals(1, mine.get("followers").asLong());
        assertTrue(containsCode(mine.get("items"), "countryCode", "pl"));
        assertTrue(containsCode(mine.get("items"), "achievementCode", "first_step"));
        api.put("/api/settings/update", hana.token(), settings("cs", false, 20, "PRIVATE"));
        assertEquals("ONLY_ME", api.get("/api/friends/feed/mine", hana.token()).json().get("audience").asString());
        api.put("/api/settings/update", hana.token(), settings("cs", false, 20, "FOLLOWERS"));

        // úprava popisku a zrušení sdílení
        api.put("/api/achievements/first_step/share", hana.token(), Map.of("note", "Polsko!"));
        assertTrue(containsCode(api.get("/api/friends/feed", ivo.token()).json(), "note", "Polsko!"));
        api.delete("/api/achievements/first_step/share", hana.token());
        assertFalse(containsCode(api.get("/api/friends/feed", ivo.token()).json(), "type", "ACHIEVEMENT"));
    }

    @org.springframework.beans.factory.annotation.Autowired
    cz.upa.travellogbackend.repository.MileTransactionRepository mileTransactions;

    @Test
    @DisplayName("MS-19 Odměny: denní odměna se sérií, kolo štěstí, denní úkoly s bonusem a nákup v obchodě za míle")
    void ms19_rewards() {
        Traveler jan = register("jan");
        Traveler kamila = register("kamila");
        api.put("/api/settings/update", kamila.token(), settings("cs", false, 20, "PUBLIC"));
        long kamilaTrip = addTrip(kamila, "it", "2025-05-01", "2025-05-05", "Řím").json().get("visit").get("id").asLong();

        JsonNode start = api.get("/api/rewards", jan.token()).json();
        assertEquals(0, start.get("balance").asLong());
        assertTrue(start.get("claimable").asBoolean());
        assertEquals(1, start.get("checkin").get("day").asInt());
        assertEquals(3, start.get("quests").size());

        // denní odměna jednou denně
        JsonNode checked = api.post("/api/rewards/checkin", jan.token(), "{}").json();
        assertEquals(10, checked.get("balance").asLong());
        assertTrue(checked.get("checkin").get("claimedToday").asBoolean());
        assertEquals(1, checked.get("checkin").get("streak").asInt());
        assertEquals(400, api.post("/api/rewards/checkin", jan.token(), "{}").status());

        // kolo štěstí: jedno točení denně, výhra z výsečí kola
        JsonNode spin = api.post("/api/rewards/wheel/spin", jan.token(), "{}").json();
        int won = spin.get("amount").asInt();
        assertEquals(won, spin.get("overview").get("wheel").get("segments").get(spin.get("segment").asInt()).asInt());
        assertEquals(10 + won, spin.get("overview").get("balance").asLong());
        assertEquals(400, api.post("/api/rewards/wheel/spin", jan.token(), "{}").status());

        // nesplněný úkol vyzvednout nejde; po splnění všech činností dne jdou vyzvednout všechny tři a bonus
        String firstQuest = start.get("quests").get(0).get("code").asString();
        assertEquals(400, api.post("/api/rewards/quests/" + firstQuest + "/claim", jan.token(), "{}").status());
        long ownTrip = addTrip(jan, "fr", "2025-06-01", "2025-06-03", null).json().get("visit").get("id").asLong();
        api.put("/api/trips/" + kamilaTrip + "/like", jan.token(), Map.of());
        api.post("/api/trips/" + kamilaTrip + "/comments", jan.token(), Map.of("text", "Krása"));
        playQuiz(jan, "FLAGS", 7);
        api.post("/api/visits/" + ownTrip + "/entries", jan.token(), Map.of("entryDate", "2025-06-01", "title", "Paříž"));
        api.put("/api/wishlist/JP", jan.token(), Map.of());
        api.upload("/api/visits/" + ownTrip + "/photos", jan.token(), "files", "a.jpg", "image/jpeg", JPEG);
        long before = api.get("/api/rewards", jan.token()).json().get("balance").asLong();
        for (JsonNode quest : start.get("quests")) {
            ApiClient.Response claimed = api.post("/api/rewards/quests/" + quest.get("code").asString() + "/claim", jan.token(), "{}");
            assertEquals(200, claimed.status(), claimed.body());
        }
        assertEquals(400, api.post("/api/rewards/quests/" + firstQuest + "/claim", jan.token(), "{}").status());
        JsonNode bonus = api.post("/api/rewards/quests/bonus/claim", jan.token(), "{}").json();
        assertEquals(before + 3 * 20 + 30, bonus.get("balance").asLong());
        assertTrue(bonus.get("questBonus").get("claimed").asBoolean());
        assertFalse(bonus.get("claimable").asBoolean());

        // obchod: na drahou odměnu míle nestačí; extra točení přidá točení, kupon dostane kód a platnost
        assertEquals(400, api.post("/api/rewards/shop/lounge/buy", jan.token(), "{}").status());
        assertEquals(404, api.post("/api/rewards/shop/unknown/buy", jan.token(), "{}").status());
        JsonNode extra = api.post("/api/rewards/shop/extra_spin/buy", jan.token(), "{}").json();
        assertEquals(1, extra.get("wheel").get("spinsLeft").asInt());
        assertEquals(200, api.post("/api/rewards/wheel/spin", jan.token(), "{}").status());
        cz.upa.travellogbackend.model.User janUser = userRepository.findById(jan.id()).orElseThrow();
        mileTransactions.save(new cz.upa.travellogbackend.model.MileTransaction(janUser, 1000,
                cz.upa.travellogbackend.model.MileTransaction.Reason.QUEST, "test-grant"));
        long rich = api.get("/api/rewards", jan.token()).json().get("balance").asLong();
        JsonNode bought = api.post("/api/rewards/shop/flight_10/buy", jan.token(), "{}").json();
        assertEquals(rich - 550, bought.get("balance").asLong());
        JsonNode voucher = bought.get("purchases").get(0);
        assertEquals("flight_10", voucher.get("code").asString());
        assertTrue(voucher.get("voucherCode").asString().matches("TL-[A-Z0-9]{8}"));
        assertFalse(voucher.get("validUntil").isNull());
        assertEquals(401, api.get("/api/rewards", null).status());
    }

    private JsonNode reportedItem(JsonNode items, String type, long id) {
        for (JsonNode item : items) {
            if (type.equals(item.get("targetType").asString()) && item.get("targetId").asLong() == id) return item;
        }
        return null;
    }

    @Test
    @DisplayName("MS-20 Nahlášení obsahu: cestovatel nahlásí cestu či komentář, administrátor obsah ponechá, odebere nebo zablokuje autora")
    void ms20_contentReports() {
        Traveler admin = registerAdmin("moderator");
        Traveler ada = register("ada");
        Traveler ota = register("ota");
        Traveler eva = register("eva");
        Traveler cizi = register("cizi");
        befriend(ota, ada);
        befriend(eva, ada);
        long tripId = addTrip(ada, "gr", "2025-06-01", "2025-06-05", "Nevhodný popisek").json().get("visit").get("id").asLong();
        long commentId = api.post("/api/trips/" + tripId + "/comments", ota.token(), Map.of("text", "Kupte levné hodinky!"))
                .json().get("comments").get(0).get("id").asLong();

        // nahlásit jde jen cizí obsah, který uživatel vidí; opakované nahlášení se nezapočítá
        Map<String, Object> tripReport = Map.of("targetType", "TRIP", "targetId", tripId, "reason", "OFFENSIVE", "detail", "Urážlivý popisek");
        assertEquals(204, api.post("/api/reports", ota.token(), tripReport).status());
        assertEquals(204, api.post("/api/reports", ota.token(), tripReport).status());
        assertEquals(400, api.post("/api/reports", ada.token(), Map.of("targetType", "TRIP", "targetId", tripId, "reason", "SPAM")).status());
        assertEquals(404, api.post("/api/reports", cizi.token(), Map.of("targetType", "TRIP", "targetId", tripId, "reason", "SPAM")).status());
        assertEquals(400, api.post("/api/reports", eva.token(), Map.of("targetType", "TRIP", "targetId", tripId, "reason", "BORING")).status());
        assertEquals(204, api.post("/api/reports", ada.token(), Map.of("targetType", "COMMENT", "targetId", commentId, "reason", "SPAM")).status());
        assertEquals(204, api.post("/api/reports", eva.token(), Map.of("targetType", "COMMENT", "targetId", commentId, "reason", "SPAM")).status());

        // fronta administrátora: komentář (2 nahlášení) před cestou (1), běžný uživatel do ní nesmí
        assertEquals(403, api.get("/api/admin/reports", ada.token()).status());
        JsonNode open = api.get("/api/admin/reports", admin.token()).json();
        assertEquals(2, open.size());
        assertEquals("COMMENT", open.get(0).get("targetType").asString());
        assertEquals(2, open.get(0).get("reports").asLong());
        assertEquals(2, open.get(0).get("reasons").get("SPAM").asLong());
        assertEquals("Kupte levné hodinky!", open.get(0).get("text").asString());
        JsonNode trip = reportedItem(open, "TRIP", tripId);
        assertEquals("Nevhodný popisek", trip.get("text").asString());
        assertEquals("Urážlivý popisek", trip.get("details").get(0).asString());
        assertEquals(2, api.get("/api/admin/reports/count", admin.token()).json().get("open").asLong());

        // odebraný komentář zmizí a autor dostane upozornění od moderátora
        assertEquals(204, api.post("/api/admin/reports/COMMENT/" + commentId + "/resolve", admin.token(), Map.of("action", "REMOVE")).status());
        assertEquals(0, api.get("/api/trips/" + tripId + "/reactions", ada.token()).json().get("comments").size());
        JsonNode moderation = null;
        for (JsonNode n : api.get("/api/notifications", ota.token()).json().get("items")) {
            if ("MODERATION_COMMENT".equals(n.get("type").asString())) moderation = n;
        }
        assertNotNull(moderation);
        assertTrue(moderation.get("actor").isNull());
        assertEquals("gr", moderation.get("countryCode").asString());
        assertEquals(404, api.post("/api/admin/reports/COMMENT/" + commentId + "/resolve", admin.token(), Map.of("action", "KEEP")).status());

        // ponechaná cesta zůstane beze změny a přesune se mezi vyřízené
        assertEquals(204, api.post("/api/admin/reports/TRIP/" + tripId + "/resolve", admin.token(), Map.of("action", "KEEP")).status());
        assertEquals("Nevhodný popisek", api.get("/api/profiles/trips/" + tripId, ota.token()).json().get("trip").get("note").asString());
        assertEquals(0, api.get("/api/admin/reports", admin.token()).json().size());
        assertEquals("KEPT", reportedItem(api.get("/api/admin/reports?resolved=true", admin.token()).json(), "TRIP", tripId)
                .get("resolution").asString());

        // nové nahlášení cesty: popisek se odebere; při dalším autora moderátor zablokuje
        api.post("/api/reports", eva.token(), Map.of("targetType", "TRIP", "targetId", tripId, "reason", "INAPPROPRIATE"));
        assertEquals(204, api.post("/api/admin/reports/TRIP/" + tripId + "/resolve", admin.token(), Map.of("action", "REMOVE")).status());
        assertTrue(api.get("/api/profiles/trips/" + tripId, ota.token()).json().get("trip").get("note").isNull());
        assertTrue(containsCode(api.get("/api/notifications", ada.token()).json().get("items"), "type", "MODERATION_NOTE"));
        long secondTrip = addTrip(ada, "al", "2025-08-01", "2025-08-03", "Další").json().get("visit").get("id").asLong();
        api.post("/api/reports", ota.token(), Map.of("targetType", "TRIP", "targetId", secondTrip, "reason", "SPAM"));
        assertEquals(204, api.post("/api/admin/reports/TRIP/" + secondTrip + "/resolve", admin.token(), Map.of("action", "BLOCK_USER")).status());
        assertNotEquals(200, login(ada.email(), PASSWORD).status());

        JsonNode actions = api.get("/api/admin/actions?size=20", admin.token()).json().get("items");
        assertTrue(containsCode(actions, "action", "RESOLVE_REPORT"));
        assertTrue(containsCode(actions, "action", "DELETE_COMMENT"));
        assertTrue(containsCode(actions, "action", "CLEAR_NOTE"));
        assertTrue(containsCode(actions, "action", "BLOCK_USER"));
    }

    @Test
    @DisplayName("MS-21 Spolucestující: autor označí přátele u cesty, označený ji vidí u sebe, dostane upozornění a může se odebrat")
    void ms21_tripCompanions() {
        Traveler lea = register("lea");
        Traveler max = register("max");
        Traveler ivo = register("ivo");
        Traveler cizi = register("cizi");
        befriend(max, lea);
        befriend(ivo, lea);
        long tripId = addTrip(lea, "no", "2025-07-01", "2025-07-08", "Fjordy").json().get("visit").get("id").asLong();
        String companions = "/api/visits/" + tripId + "/companions";

        // označit jde jen přátele (ne sebe, ne cizí), cizí cestu nikdo jiný než autor neupraví
        assertEquals(400, api.put(companions, lea.token(), Map.of("userIds", List.of(cizi.id()))).status());
        assertEquals(400, api.put(companions, lea.token(), Map.of("userIds", List.of(lea.id()))).status());
        assertEquals(404, api.put(companions, max.token(), Map.of("userIds", List.of(ivo.id()))).status());
        JsonNode tagged = api.put(companions, lea.token(), Map.of("userIds", List.of(max.id(), ivo.id()))).json();
        assertEquals(2, tagged.size());
        assertEquals(max.username(), tagged.get(0).get("username").asString());

        // spolucestující je u cesty v Aktivitě i v detailu, označený ji má u sebe a dostal upozornění
        JsonNode post = null;
        for (JsonNode item : api.get("/api/friends/feed", max.token()).json()) {
            if (item.path("tripId").asLong() == tripId) post = item;
        }
        assertNotNull(post);
        assertEquals(2, post.get("trip").get("companions").size());
        JsonNode mine = api.get("/api/visits/tagged", max.token()).json();
        assertEquals(1, mine.size());
        assertEquals(tripId, mine.get(0).get("trip").get("id").asLong());
        assertEquals(lea.username(), mine.get(0).get("owner").get("username").asString());
        assertTrue(containsCode(api.get("/api/notifications", max.token()).json().get("items"), "type", "TRIP_COMPANION"));

        // úprava seznamu: ivo zůstane, max odejde; označený se může odebrat i sám
        assertEquals(1, api.put(companions, lea.token(), Map.of("userIds", List.of(ivo.id()))).json().size());
        assertEquals(0, api.get("/api/visits/tagged", max.token()).json().size());
        assertEquals(204, api.delete(companions + "/me", ivo.token()).status());
        assertEquals(404, api.delete(companions + "/me", ivo.token()).status());
        assertEquals(0, api.get("/api/visits/my-visits", lea.token()).json().get(0).get("companions").size());

        // po zablokování označení mezi nimi zmizí
        api.put(companions, lea.token(), Map.of("userIds", List.of(max.id())));
        assertEquals(200, api.put("/api/blocks/" + lea.id(), max.token(), Map.of()).status());
        assertEquals(0, api.get("/api/visits/tagged", max.token()).json().size());
        assertEquals(0, api.get("/api/visits/my-visits", lea.token()).json().get(0).get("companions").size());
    }

    @Test
    @DisplayName("MS-22 Označení v komentáři: označit jde kohokoli, upozornění dostane každý (kdo cestu nevidí, bez obsahu); @jméno vede na profil")
    void ms22_commentMentions() {
        Traveler ina = register("ina");
        Traveler ota = register("ota");
        Traveler eva = register("eva");
        Traveler zed = register("zed");
        befriend(ota, ina);
        befriend(eva, ina);
        befriend(zed, ota);
        long tripId = addTrip(ina, "pt", "2025-05-01", "2025-05-05", null).json().get("visit").get("id").asLong();
        String trip = "/api/trips/" + tripId;

        // bez hledání návrhy z okolí cesty (autorka, přátelé), s hledáním kdokoli – u každého je vidět, jestli cestu uvidí
        JsonNode nearby = api.get(trip + "/mention-candidates", ota.token()).json();
        assertEquals(ina.username(), nearby.get(0).get("person").get("username").asString());
        assertTrue(nearby.get(0).get("canSee").asBoolean());
        JsonNode found = api.get(trip + "/mention-candidates?q=" + eva.username(), ota.token()).json();
        assertEquals(eva.username(), found.get(0).get("person").get("username").asString());
        JsonNode zedFound = api.get(trip + "/mention-candidates?q=" + zed.username(), ota.token()).json();
        assertEquals(zed.username(), zedFound.get(0).get("person").get("username").asString());
        assertFalse(zedFound.get(0).get("canSee").asBoolean(), "zed is not the author's friend, cannot see the trip");

        String text = "Příště s @" + eva.username() + ", @" + zed.username() + " a @" + ina.username() + ".";
        JsonNode comment = api.post(trip + "/comments", ota.token(), Map.of("text", text)).json().get("comments").get(0);
        JsonNode mentions = comment.get("mentions");
        assertEquals(3, mentions.size());
        assertEquals(eva.username(), mentions.get(0).get("username").asString());
        assertEquals(zed.username(), mentions.get(1).get("username").asString());

        // upozornění dostane eva i zed; zed cestu nevidí, proto bez textu komentáře a bez země; autorce už přišlo upozornění na komentář
        JsonNode zedMention = null;
        for (JsonNode n : api.get("/api/notifications", zed.token()).json().get("items")) {
            if ("COMMENT_MENTION".equals(n.get("type").asString())) zedMention = n;
        }
        assertNotNull(zedMention);
        assertTrue(zedMention.get("text").isNull());
        assertTrue(zedMention.get("countryCode").isNull());
        assertEquals(403, api.get("/api/profiles/trips/" + tripId, zed.token()).status());
        assertEquals(ina.username(), api.get("/api/profiles/trips/" + tripId + "/owner", zed.token()).json().get("username").asString());
        assertTrue(containsCode(api.get("/api/notifications", eva.token()).json().get("items"), "type", "COMMENT_MENTION"));
        assertFalse(containsCode(api.get("/api/notifications", ina.token()).json().get("items"), "type", "COMMENT_MENTION"));
        assertTrue(containsCode(api.get("/api/notifications", ina.token()).json().get("items"), "type", "TRIP_COMMENT"));

        // označení je i v náhledu komentáře v Aktivitě; úprava textu označení přepočítá
        JsonNode preview = null;
        for (JsonNode item : api.get("/api/friends/feed", eva.token()).json()) {
            if (item.path("tripId").asLong() == tripId) preview = item.get("latestComments").get(0);
        }
        assertNotNull(preview);
        assertEquals(3, preview.get("mentions").size());
        long commentId = comment.get("id").asLong();
        JsonNode edited = api.put(trip + "/comments/" + commentId, ota.token(), Map.of("text", "Bez označení")).json().get("comments").get(0);
        assertEquals(0, edited.get("mentions").size());
        assertFalse(containsCode(api.get("/api/notifications", eva.token()).json().get("items"), "type", "COMMENT_MENTION"));
    }

    @Test
    @DisplayName("MS-23 Sledování jako na Instagramu: veřejný účet hned, soukromý po schválení, vzájemné = přátelé, odebrání a počty")
    void ms23_following() {
        Traveler ali = register("ali");
        Traveler bea = register("bea");
        Traveler cyril = register("cyril");
        long beaTrip = addTrip(bea, "hr", "2025-07-01", "2025-07-05", "Ostrovy").json().get("visit").get("id").asLong();

        // bea má soukromý účet (výchozí): sledování je žádost, dokud ji neschválí, profil ani cestu ali nevidí
        assertEquals("REQUESTED", api.post("/api/follows/" + bea.id(), ali.token(), "{}").json().get("relation").asString());
        JsonNode beaProfile = api.get("/api/profiles/" + bea.id(), ali.token()).json();
        assertFalse(beaProfile.get("visible").asBoolean());
        assertEquals(0, beaProfile.get("followers").asLong());
        assertEquals(403, api.get("/api/profiles/trips/" + beaTrip, ali.token()).status());
        assertEquals("REQUESTED", api.get("/api/profiles/" + ali.id(), bea.token()).json().get("user").get("followsMe").asString());
        assertEquals(1, api.get("/api/follows/requests/count", bea.token()).json().get("incoming").asLong());
        assertTrue(containsCode(api.get("/api/notifications", bea.token()).json().get("items"), "type", "FOLLOW_REQUEST"));

        // schválením ji ali sleduje a vidí její cesty, i když ona jeho ne (nejsou přátelé)
        assertEquals("APPROVED", api.post("/api/follows/requests/" + ali.id() + "/approve", bea.token(), "{}").json().get("followsMe").asString());
        assertTrue(api.get("/api/profiles/" + bea.id(), ali.token()).json().get("visible").asBoolean());
        assertEquals(200, api.get("/api/profiles/trips/" + beaTrip, ali.token()).status());
        assertEquals("FOLLOWING", api.get("/api/profiles/" + bea.id(), ali.token()).json().get("user").get("relation").asString());
        assertEquals(0, api.get("/api/friends", ali.token()).json().size());
        assertTrue(containsCode(api.get("/api/friends/feed", ali.token()).json(), "countryCode", "hr"));

        // veřejný účet jde sledovat hned; vzájemné sledování = přátelé
        api.put("/api/settings/update", ali.token(), settings("cs", false, 20, "PUBLIC"));
        assertEquals("FRIEND", api.post("/api/follows/" + ali.id(), bea.token(), "{}").json().get("relation").asString());
        assertTrue(containsCode(api.get("/api/notifications", ali.token()).json().get("items"), "type", "NEW_FOLLOWER"));
        JsonNode counts = api.get("/api/follows/counts", ali.token()).json();
        assertEquals(1, counts.get("followers").asLong());
        assertEquals(1, counts.get("following").asLong());
        assertEquals(1, counts.get("friends").asLong());

        // přepnutí na veřejný účet schválí čekající žádosti
        assertEquals("REQUESTED", api.post("/api/follows/" + bea.id(), cyril.token(), "{}").json().get("relation").asString());
        api.put("/api/settings/update", bea.token(), settings("cs", false, 20, "PUBLIC"));
        assertEquals("FOLLOWING", api.get("/api/profiles/" + bea.id(), cyril.token()).json().get("user").get("relation").asString());

        // přestat sledovat: bea dál sleduje aliho; odebrat sledujícího: cyril už beu nesleduje
        assertEquals("NONE", api.delete("/api/follows/" + bea.id(), ali.token()).json().get("relation").asString());
        assertEquals("APPROVED", api.get("/api/profiles/" + bea.id(), ali.token()).json().get("user").get("followsMe").asString());
        assertEquals(0, api.get("/api/friends", ali.token()).json().size());
        assertEquals(404, api.delete("/api/follows/" + bea.id(), ali.token()).status());
        assertEquals("NONE", api.delete("/api/follows/followers/" + cyril.id(), bea.token()).json().get("followsMe").asString());
        assertEquals(0, api.get("/api/follows/following", cyril.token()).json().size());
        assertEquals(1, api.get("/api/follows/followers", ali.token()).json().size());
    }

    @Test
    @DisplayName("MS-24 Soukromé zprávy: přátelé píšou rovnou, ostatním přijde žádost, skupina přátel, blokace")
    void ms24_messages() {
        Traveler ali = register("ali");
        Traveler bea = register("bea");
        Traveler cyril = register("cyril");
        Traveler dana = register("dana");
        Traveler emil = register("emil");
        befriend(ali, bea);
        befriend(ali, cyril);
        long aliTrip = addTrip(ali, "pt", "2025-04-01", "2025-04-06", "Lisabon").json().get("visit").get("id").asLong();

        // přátelé: konverzace je hned aktivní; opakované otevření vrátí tutéž, prázdná se v seznamu neukazuje
        JsonNode direct = api.post("/api/conversations/direct/" + bea.id(), ali.token(), "{}").json();
        long conv = direct.get("id").asLong();
        assertEquals("ACTIVE", direct.get("status").asString());
        assertFalse(direct.get("pending").asBoolean());
        assertTrue(direct.get("canSend").asBoolean());
        assertEquals(conv, api.post("/api/conversations/direct/" + ali.id(), bea.token(), "{}").json().get("id").asLong());
        assertEquals(0, api.get("/api/conversations", bea.token()).json().size());

        // text, album obrázků a sdílená cesta; prázdná zpráva ani víc než deset obrázků se neuloží
        String messages = "/api/conversations/" + conv + "/messages";
        ApiClient.Response hello = api.form(messages, ali.token(), Map.of("body", "  Ahoj, jedeš v létě?  "), null, null, null);
        assertEquals(201, hello.status(), hello.body());
        assertEquals("Ahoj, jedeš v létě?", hello.json().get("body").asString());
        JsonNode photo = api.formFiles(messages, ali.token(), Map.of(), "images",
                List.of(Map.entry("lisabon.jpg", JPEG), Map.entry("porto.jpg", JPEG))).json();
        assertEquals(2, photo.get("imageUrls").size(), photo.toString());
        for (JsonNode url : photo.get("imageUrls")) {
            assertTrue(url.asString().startsWith("/api/files/messages/" + conv + "/"), photo.toString());
            assertEquals(200, api.get(url.asString(), null).status());
        }
        List<Map.Entry<String, byte[]>> eleven = java.util.stream.IntStream.range(0, 11)
                .mapToObj(i -> Map.entry("p" + i + ".jpg", JPEG)).toList();
        assertEquals(400, api.formFiles(messages, ali.token(), Map.of(), "images", eleven).status());
        JsonNode shared = api.form(messages, ali.token(), Map.of("tripId", String.valueOf(aliTrip)), null, null, null).json();
        assertEquals("pt", shared.get("trip").get("countryCode").asString());
        assertEquals(400, api.form(messages, ali.token(), Map.of("body", "   "), null, null, null).status());

        // bea: tři nepřečtené zprávy od nejstarší; po přečtení nula a ali vidí, kam dočetla
        assertEquals(3, api.get("/api/conversations/unread", bea.token()).json().get("messages").asLong());
        JsonNode beaList = api.get("/api/conversations", bea.token()).json();
        assertEquals(1, beaList.size());
        assertEquals(3, beaList.get(0).get("unread").asLong());
        JsonNode page = api.get(messages, bea.token()).json();
        assertEquals(3, page.get("items").size());
        assertEquals("Ahoj, jedeš v létě?", page.get("items").get(0).get("body").asString());
        long lastId = page.get("items").get(2).get("id").asLong();
        assertEquals(204, api.post("/api/conversations/" + conv + "/read", bea.token(), Map.of("messageId", lastId)).status());
        assertEquals(0, api.get("/api/conversations/unread", bea.token()).json().get("messages").asLong());
        assertEquals(lastId, api.get("/api/conversations/" + conv, ali.token()).json().get("members").get(0).get("lastReadId").asLong());

        // cizí konverzace se tváří jako neexistující
        assertEquals(404, api.get(messages, cyril.token()).status());
        assertEquals(404, api.form(messages, cyril.token(), Map.of("body", "Ahoj"), null, null, null).status());

        // dana není přítelkyně: její zpráva je pro aliho žádost; odpovědět může až po přijetí
        long request = api.post("/api/conversations/direct/" + ali.id(), dana.token(), "{}").json().get("id").asLong();
        String requestMessages = "/api/conversations/" + request + "/messages";
        assertEquals(201, api.form(requestMessages, dana.token(), Map.of("body", "Můžu se zeptat na Lisabon?"), null, null, null).status());
        assertTrue(api.get("/api/conversations/" + request, dana.token()).json().get("pending").asBoolean());
        assertEquals(1, api.get("/api/conversations/unread", ali.token()).json().get("requests").asLong());
        assertEquals("REQUEST", api.get("/api/conversations/" + request, ali.token()).json().get("status").asString());
        assertEquals(403, api.form(requestMessages, ali.token(), Map.of("body", "Jasně"), null, null, null).status());
        assertEquals("ACTIVE", api.post("/api/conversations/" + request + "/accept", ali.token(), "{}").json().get("status").asString());
        assertEquals(201, api.form(requestMessages, ali.token(), Map.of("body", "Jasně, ptej se"), null, null, null).status());
        assertFalse(api.get("/api/conversations/" + request, dana.token()).json().get("pending").asBoolean());
        assertEquals(0, api.get("/api/conversations/unread", ali.token()).json().get("requests").asLong());

        // odmítnutá žádost zmizí oběma
        long spam = api.post("/api/conversations/direct/" + bea.id(), emil.token(), "{}").json().get("id").asLong();
        api.form("/api/conversations/" + spam + "/messages", emil.token(), Map.of("body", "Kup si můj průvodce!"), null, null, null);
        assertEquals(204, api.post("/api/conversations/" + spam + "/decline", bea.token(), "{}").status());
        assertEquals(404, api.get("/api/conversations/" + spam, emil.token()).status());
        assertEquals(1, api.get("/api/conversations", bea.token()).json().size());

        // skupina jen z vlastních přátel; zpráva od člena dorazí ostatním, odchodem člen konverzaci ztratí
        assertEquals(400, api.post("/api/conversations/groups", ali.token(),
                Map.of("name", "Výlet", "memberIds", List.of(bea.id(), dana.id()))).status());
        JsonNode group = api.post("/api/conversations/groups", ali.token(),
                Map.of("name", "Portugalsko 2026", "memberIds", List.of(bea.id(), cyril.id()))).json();
        long groupId = group.get("id").asLong();
        assertEquals("GROUP", group.get("type").asString());
        assertEquals(2, group.get("members").size());
        assertEquals(201, api.form("/api/conversations/" + groupId + "/messages", cyril.token(), Map.of("body", "Beru stan!"), null, null, null).status());
        assertEquals(1, api.get("/api/conversations/unread", bea.token()).json().get("messages").asLong());
        assertEquals("Portugalsko", api.put("/api/conversations/" + groupId + "/name", bea.token(), Map.of("name", "Portugalsko")).json().get("name").asString());
        assertEquals(204, api.delete("/api/conversations/" + groupId + "/members/me", cyril.token()).status());
        assertEquals(404, api.get("/api/conversations/" + groupId, cyril.token()).status());
        assertEquals(1, api.get("/api/conversations/" + groupId, ali.token()).json().get("members").size());

        // po zablokování psát nejde, konverzace zůstane jen ke čtení
        assertEquals(200, api.put("/api/blocks/" + ali.id(), bea.token(), "{}").status());
        assertEquals(403, api.form(messages, ali.token(), Map.of("body", "Haló?"), null, null, null).status());
        assertFalse(api.get("/api/conversations/" + conv, ali.token()).json().get("canSend").asBoolean());
        assertEquals(403, api.post("/api/conversations/direct/" + bea.id(), ali.token(), "{}").status());
        assertEquals(3, api.get(messages, ali.token()).json().get("items").size());
    }

    @Test
    @DisplayName("MS-25 Zprávy: odpověď s citací, reakce emoji a smazání vlastní zprávy")
    void ms25_messageRepliesReactions() {
        Traveler ali = register("ali");
        Traveler bea = register("bea");
        Traveler cyril = register("cyril");
        befriend(ali, bea);
        befriend(ali, cyril);
        long conv = api.post("/api/conversations/direct/" + bea.id(), ali.token(), "{}").json().get("id").asLong();
        long other = api.post("/api/conversations/direct/" + cyril.id(), ali.token(), "{}").json().get("id").asLong();
        String messages = "/api/conversations/" + conv + "/messages";

        // odpověď nese náhled citované zprávy; citovat jde jen zprávu ze stejné konverzace
        long question = api.form(messages, ali.token(), Map.of("body", "Kdy letíš?"), null, null, null).json().get("id").asLong();
        long foreign = api.form("/api/conversations/" + other + "/messages", ali.token(), Map.of("body", "Ahoj"), null, null, null)
                .json().get("id").asLong();
        JsonNode reply = api.form(messages + "?replyToId=" + question, bea.token(), Map.of("body", "V pátek"), null, null, null).json();
        assertEquals(question, reply.get("replyTo").get("id").asLong(), reply.toString());
        assertEquals("Kdy letíš?", reply.get("replyTo").get("body").asString());
        assertEquals(ali.id(), reply.get("replyTo").get("senderId").asLong());
        assertEquals(404, api.form(messages + "?replyToId=" + foreign, bea.token(), Map.of("body", "?"), null, null, null).status());

        // reakce: jedna na člověka (další ji přepíše), neznámý kód se odmítne, zrušením zmizí
        String reaction = messages + "/" + question + "/reaction";
        assertEquals("HEART", api.put(reaction, bea.token(), Map.of("reaction", "HEART")).json().get("reactions").get(0).get("reaction").asString());
        JsonNode changed = api.put(reaction, bea.token(), Map.of("reaction", "FIRE")).json();
        assertEquals(1, changed.get("reactions").size(), changed.toString());
        assertEquals("FIRE", changed.get("reactions").get(0).get("reaction").asString());
        assertEquals(bea.id(), changed.get("reactions").get(0).get("userId").asLong());
        assertEquals(2, api.put(reaction, ali.token(), Map.of("reaction", "LIKE")).json().get("reactions").size());
        assertEquals(400, api.put(reaction, bea.token(), Map.of("reaction", "POOP")).status());
        assertEquals(404, api.put(reaction, cyril.token(), Map.of("reaction", "HEART")).status());
        assertEquals(1, api.delete(reaction, bea.token()).json().get("reactions").size());

        // smazat jde jen vlastní zprávu; zůstane po ní zástupná zpráva bez obsahu a obrázků
        long photo = api.formFiles(messages, ali.token(), Map.of("body", "Mapa letiště"), "images",
                List.of(Map.entry("letiste.jpg", JPEG))).json().get("id").asLong();
        long answer = api.form(messages + "?replyToId=" + photo, bea.token(), Map.of("body", "Díky!"), null, null, null).json().get("id").asLong();
        assertEquals(403, api.delete(messages + "/" + photo, bea.token()).status());
        assertEquals(204, api.delete(messages + "/" + photo, ali.token()).status());
        JsonNode items = api.get(messages, bea.token()).json().get("items");
        JsonNode deleted = null;
        JsonNode quoting = null;
        for (JsonNode item : items) {
            if (item.get("id").asLong() == photo) deleted = item;
            if (item.get("id").asLong() == answer) quoting = item;
        }
        assertNotNull(deleted, items.toString());
        assertTrue(deleted.get("deleted").asBoolean());
        assertTrue(deleted.get("body").isNull());
        assertEquals(0, deleted.get("imageUrls").size());
        assertNotNull(quoting, items.toString());
        assertTrue(quoting.get("replyTo").get("deleted").asBoolean(), quoting.toString());

        // na smazanou zprávu už nejde odpovědět ani reagovat
        assertEquals(400, api.form(messages + "?replyToId=" + photo, bea.token(), Map.of("body", "?"), null, null, null).status());
        assertEquals(400, api.put(messages + "/" + photo + "/reaction", bea.token(), Map.of("reaction", "SAD")).status());

        // po smazání účtu zmizí jeho zprávy i reakce, citace u ostatních se jen odpojí
        api.put(messages + "/" + answer + "/reaction", ali.token(), Map.of("reaction", "WOW"));
        Traveler admin = registerAdmin("moderator");
        assertEquals(200, api.delete("/api/users/" + ali.id(), admin.token()).status());
        JsonNode left = api.get(messages, bea.token()).json().get("items");
        assertEquals(2, left.size(), left.toString());
        assertEquals("V pátek", left.get(0).get("body").asString());
        assertTrue(left.get(0).get("replyTo").isNull(), left.toString());
        assertEquals("Díky!", left.get(1).get("body").asString());
        assertEquals(0, left.get(1).get("reactions").size());
    }

    @Test
    @DisplayName("MS-26 Nahlášení zprávy: účastník nahlásí cizí zprávu (i v žádosti o zprávu), administrátor vidí jen ji a zprávu odebere nebo zablokuje autora")
    void ms26_messageReports() {
        Traveler admin = registerAdmin("moderator");
        Traveler ali = register("ali");
        Traveler bea = register("bea");
        Traveler cyril = register("cyril");
        Traveler dana = register("dana");
        befriend(ali, bea);
        long conv = api.post("/api/conversations/direct/" + bea.id(), ali.token(), "{}").json().get("id").asLong();
        String messages = "/api/conversations/" + conv + "/messages";
        long hello = api.form(messages, ali.token(), Map.of("body", "Ahoj"), null, null, null).json().get("id").asLong();
        long rude = api.formFiles(messages, ali.token(), Map.of("body", "Urážka"), "images",
                List.of(Map.entry("urazka.jpg", JPEG))).json().get("id").asLong();

        // nahlásit jde jen cizí zprávu z vlastní konverzace; opakované nahlášení se nezapočítá
        Map<String, Object> report = Map.of("targetType", "MESSAGE", "targetId", rude, "reason", "OFFENSIVE", "detail", "Uráží mě");
        assertEquals(204, api.post("/api/reports", bea.token(), report).status());
        assertEquals(204, api.post("/api/reports", bea.token(), report).status());
        assertEquals(400, api.post("/api/reports", ali.token(), Map.of("targetType", "MESSAGE", "targetId", rude, "reason", "SPAM")).status());
        assertEquals(404, api.post("/api/reports", cyril.token(), Map.of("targetType", "MESSAGE", "targetId", rude, "reason", "SPAM")).status());

        // nevyžádanou zprávu nahlásí i příjemce žádosti o zprávu, aniž by ji přijal
        long request = api.post("/api/conversations/direct/" + bea.id(), dana.token(), "{}").json().get("id").asLong();
        long spam = api.form("/api/conversations/" + request + "/messages", dana.token(), Map.of("body", "Levné letenky!"), null, null, null)
                .json().get("id").asLong();
        assertEquals(204, api.post("/api/reports", bea.token(), Map.of("targetType", "MESSAGE", "targetId", spam, "reason", "SPAM")).status());

        // administrátor vidí jen nahlášenou zprávu (text a obrázek), bez cesty a bez zbytku konverzace
        JsonNode open = api.get("/api/admin/reports", admin.token()).json();
        assertEquals(2, open.size(), open.toString());
        JsonNode item = reportedItem(open, "MESSAGE", rude);
        assertEquals("Urážka", item.get("text").asString());
        assertEquals(1, item.get("photos").size());
        assertEquals(200, api.get(item.get("photos").get(0).get("url").asString(), null).status());
        assertTrue(item.get("tripId").isNull());
        assertEquals(ali.id(), item.get("owner").get("id").asLong());
        assertEquals("Uráží mě", item.get("details").get(0).asString());
        assertFalse(open.toString().contains("Ahoj"), open.toString());

        // odebraná zpráva zmizí u obou účastníků, autor dostane upozornění bez obsahu; smazanou už nahlásit nejde
        assertEquals(204, api.post("/api/admin/reports/MESSAGE/" + rude + "/resolve", admin.token(), Map.of("action", "REMOVE")).status());
        JsonNode removed = null;
        for (JsonNode m : api.get(messages, bea.token()).json().get("items")) {
            if (m.get("id").asLong() == rude) removed = m;
        }
        assertNotNull(removed);
        assertTrue(removed.get("deleted").asBoolean());
        assertTrue(removed.get("body").isNull());
        JsonNode moderation = null;
        for (JsonNode n : api.get("/api/notifications", ali.token()).json().get("items")) {
            if ("MODERATION_MESSAGE".equals(n.get("type").asString())) moderation = n;
        }
        assertNotNull(moderation);
        assertTrue(moderation.get("actor").isNull());
        assertTrue(moderation.get("tripId").isNull());
        assertTrue(moderation.get("text").isNull());
        assertEquals(400, api.post("/api/reports", bea.token(), Map.of("targetType", "MESSAGE", "targetId", rude, "reason", "SPAM")).status());
        assertEquals(204, api.post("/api/reports", bea.token(), Map.of("targetType", "MESSAGE", "targetId", hello, "reason", "OTHER")).status());
        assertEquals(204, api.post("/api/admin/reports/MESSAGE/" + hello + "/resolve", admin.token(), Map.of("action", "KEEP")).status());
        assertEquals("Ahoj", api.get(messages, bea.token()).json().get("items").get(0).get("body").asString());

        // autora nevyžádané zprávy moderátor zablokuje
        assertEquals(204, api.post("/api/admin/reports/MESSAGE/" + spam + "/resolve", admin.token(), Map.of("action", "BLOCK_USER")).status());
        assertNotEquals(200, login(dana.email(), PASSWORD).status());
        assertEquals(0, api.get("/api/admin/reports", admin.token()).json().size());

        JsonNode actions = api.get("/api/admin/actions?size=20", admin.token()).json().get("items");
        assertTrue(containsCode(actions, "action", "DELETE_MESSAGE"));
        assertFalse(actions.toString().contains("Urážka"), actions.toString());
    }

    @Test
    @DisplayName("MS-02 Úprava a smazání cesty přepočítá úspěchy a odmítne neplatná data")
    void ms02_editAndDeleteTrip() {
        Traveler petr = register("petr");
        long tripId = addTrip(petr, "it", "2024-07-10", "2024-07-20", null).json().get("visit").get("id").asLong();

        // odjezd před příjezdem se neuloží
        ApiClient.Response invalid = api.put("/api/visits/" + tripId, petr.token(),
                Map.of("countryCode", "it", "arrivalDate", "2024-07-20", "departureDate", "2024-07-10", "note", ""));
        assertEquals(400, invalid.status());

        ApiClient.Response updated = api.put("/api/visits/" + tripId, petr.token(),
                Map.of("countryCode", "it", "arrivalDate", "2024-07-01", "departureDate", "2024-07-20", "note", "Delší pobyt"));
        assertEquals(200, updated.status(), updated.body());
        // 20 dní splní podmínku úspěchu za dlouhý pobyt
        assertTrue(containsCode(updated.json().get("newlyUnlocked"), "code", "long_stay"));

        assertEquals(200, api.delete("/api/visits/" + tripId, petr.token()).status());
        JsonNode achievements = api.get("/api/achievements", petr.token()).json();
        assertFalse(isUnlocked(achievements, "first_step"), "achievement is revoked with the last trip");
        assertFalse(isUnlocked(achievements, "long_stay"));
        assertEquals(0, api.get("/api/gamification/level", petr.token()).json().get("xp").asLong());
    }

    @Test
    @DisplayName("MS-03 Fotky cesty: nahrání, podepsaný odkaz, ochrana proti cizím zásahům a smazání")
    void ms03_tripPhotos() {
        Traveler jana = register("jana");
        Traveler stranger = register("cizi");
        long tripId = addTrip(jana, "gr", "2025-06-01", "2025-06-10", "Ostrovy").json().get("visit").get("id").asLong();

        ApiClient.Response uploaded = api.upload("/api/visits/" + tripId + "/photos", jana.token(), "files", "more.jpg", "image/jpeg", JPEG);
        assertEquals(200, uploaded.status(), uploaded.body());
        JsonNode photo = uploaded.json().get("photos").get(0);
        String url = photo.get("url").asString();
        assertTrue(url.contains("sig="), "photo is served through a signed URL");

        // podepsaný odkaz funguje bez přihlášení, pozměněný podpis ne
        assertEquals(200, api.get(url, null).status());
        assertEquals(403, api.get(url.replaceAll("sig=[^&]+", "sig=forged"), null).status());

        // video (MP4) se uloží jako médium cesty a jde přehrávat po částech (přetáčení)
        byte[] mp4 = new byte[4096];
        byte[] mp4Header = {0, 0, 0, 0x18, 'f', 't', 'y', 'p', 'i', 's', 'o', 'm'};
        System.arraycopy(mp4Header, 0, mp4, 0, mp4Header.length);
        ApiClient.Response withVideo = api.upload("/api/visits/" + tripId + "/photos", jana.token(), "files", "clip.mp4", "video/mp4", mp4);
        assertEquals(200, withVideo.status(), withVideo.body());
        JsonNode video = withVideo.json().get("photos").get(1);
        assertTrue(video.get("video").asBoolean());
        assertFalse(withVideo.json().get("photos").get(0).get("video").asBoolean());
        ApiClient.Response part = api.getRange(video.get("url").asString(), "bytes=0-99");
        assertEquals(206, part.status());
        assertEquals("bytes 0-99/4096", part.body());
        // video se nepočítá do úspěchů za fotky, ale odemkne vlastní úspěch Filmař
        JsonNode achievements = api.get("/api/achievements", jana.token()).json();
        assertTrue(isUnlocked(achievements, "first_video"));
        for (JsonNode a : achievements) {
            if ("shutterbug".equals(a.get("code").asString())) assertEquals(1, a.get("currentValue").asInt());
        }
        assertEquals(1, api.get("/api/gamification/level", jana.token()).json().get("breakdown").get("photos").asLong());

        // cizí uživatel cestu jen pro čtení neotevře (výchozí soukromí: jen přátelé), autor ano
        assertEquals(403, api.get("/api/profiles/trips/" + tripId, stranger.token()).status());
        JsonNode view = api.get("/api/profiles/trips/" + tripId, jana.token()).json();
        assertEquals(jana.username(), view.get("owner").get("username").asString());
        assertEquals(2, view.get("trip").get("photos").size());
        assertEquals(404, api.get("/api/profiles/trips/999999", jana.token()).status());
        assertEquals(200, api.delete("/api/visits/" + tripId + "/photos/" + video.get("id").asLong(), jana.token()).status());

        // soubor, který není obrázek ani video, se odmítne
        ApiClient.Response notImage = api.upload("/api/visits/" + tripId + "/photos", jana.token(), "files", "virus.jpg", "image/jpeg",
                "not an image".getBytes(StandardCharsets.UTF_8));
        assertEquals(400, notImage.status());

        // cizí uživatel fotku smazat nemůže
        int foreign = api.delete("/api/visits/" + tripId + "/photos/" + photo.get("id").asLong(), stranger.token()).status();
        assertTrue(foreign == 403 || foreign == 404, "foreign delete must be refused, was " + foreign);

        ApiClient.Response deleted = api.delete("/api/visits/" + tripId + "/photos/" + photo.get("id").asLong(), jana.token());
        assertEquals(200, deleted.status());
        assertEquals(0, deleted.json().get("photos").size());
    }

    @Test
    @DisplayName("MS-04 Plánovaná trasa se po návratu převede na cesty, budoucí trasa na naplánované cesty")
    void ms04_plannedRoute() {
        Traveler tom = register("tom");
        ApiClient.Response created = api.post("/api/routes", tom.token(), Map.of(
                "name", "Alpy 2025", "plannedStart", "2025-08-01", "plannedEnd", "2025-08-10", "note", "",
                "stops", List.of(
                        Map.of("countryCode", "at", "arrivalDate", "2025-08-01", "departureDate", "2025-08-05"),
                        Map.of("countryCode", "ch", "arrivalDate", "2025-08-05", "departureDate", "2025-08-10"))));
        assertEquals(201, created.status(), created.body());
        long routeId = created.json().get("id").asLong();

        ApiClient.Response completed = api.post("/api/routes/" + routeId + "/complete", tom.token(), "{}");
        assertEquals(200, completed.status(), completed.body());
        assertEquals(2, completed.json().get("createdTrips").asInt());
        assertFalse(completed.json().get("route").get("completedAt").isNull());
        assertTrue(containsCode(completed.json().get("newlyUnlocked"), "code", "planner"));
        assertEquals(2, api.get("/api/visits/my-visits", tom.token()).json().size());

        // dokončenou trasu nelze dokončit znovu (cesty by vznikly dvakrát)
        assertEquals(400, api.post("/api/routes/" + routeId + "/complete", tom.token(), "{}").status());

        String nextYear = LocalDate.now().plusYears(1).toString();
        long futureId = api.post("/api/routes", tom.token(), Map.of(
                "name", "Budoucnost", "note", "",
                "stops", List.of(Map.of("countryCode", "jp", "arrivalDate", nextYear, "departureDate", nextYear)))).json().get("id").asLong();
        // budoucí trasa se převede na naplánované cesty s odkazem na trasu; do statistik zatím nepatří
        long xpBefore = api.get("/api/gamification/level", tom.token()).json().get("xp").asLong();
        ApiClient.Response scheduled = api.post("/api/routes/" + futureId + "/complete", tom.token(), "{}");
        assertEquals(200, scheduled.status(), scheduled.body());
        assertEquals(1, scheduled.json().get("plannedTrips").asInt());
        assertEquals(1, scheduled.json().get("route").get("trips").size());
        assertEquals(xpBefore, api.get("/api/gamification/level", tom.token()).json().get("xp").asLong());
        JsonNode japan = null;
        for (JsonNode trip : api.get("/api/visits/my-visits", tom.token()).json()) {
            if ("jp".equals(trip.get("country").get("isoCode").asString())) japan = trip;
        }
        assertNotNull(japan);
        assertEquals("Budoucnost", japan.get("routeName").asString());
        assertEquals(futureId, japan.get("routeId").asLong());

        // smazáním trasy cesta zůstane, jen bez odkazu
        assertEquals(204, api.delete("/api/routes/" + futureId, tom.token()).status());
        for (JsonNode trip : api.get("/api/visits/my-visits", tom.token()).json()) {
            if ("jp".equals(trip.get("country").get("isoCode").asString())) assertTrue(trip.get("routeId").isNull());
        }

        // trasy jsou soukromé
        Traveler other = register("jiny");
        int foreign = api.get("/api/routes/" + routeId, other.token()).status();
        assertTrue(foreign == 403 || foreign == 404, "foreign route must be hidden, was " + foreign);
    }

    @Test
    @DisplayName("MS-05 Sledování a soukromí: žádost, schválení, přátelé, viditelnost profilu, aktivita a žebříček")
    void ms05_friendsAndPrivacy() {
        Traveler alice = register("alice");
        Traveler bob = register("bob");
        Traveler carol = register("carol");
        addTrip(alice, "jp", "2025-03-01", "2025-03-14", "Sakury");

        // hledání najde cestovatele, ale nikdy neprozradí e-mail
        JsonNode found = api.get("/api/profiles/search?q=" + alice.username(), carol.token()).json();
        assertTrue(containsCode(found, "username", alice.username()));
        assertTrue(found.get(0).path("email").isMissingNode(), "search results must not contain e-mail");

        // výchozí účet je soukromý: sledování je žádost, kterou schválí jen sledovaný
        assertEquals("REQUESTED", api.post("/api/follows/" + alice.id(), bob.token(), "{}").json().get("relation").asString());
        assertEquals(404, api.post("/api/follows/requests/" + alice.id() + "/approve", bob.token(), "{}").status());
        // přátelé = vzájemné sledování (oba žádost schválí)
        befriend(bob, alice);
        assertTrue(containsCode(api.get("/api/friends", bob.token()).json(), "username", alice.username()));
        assertTrue(isUnlocked(api.get("/api/achievements", alice.token()).json(), "social_traveler"));

        // výchozí soukromý účet: schválený sledující profil vidí, cizí uživatel ne
        assertTrue(api.get("/api/profiles/" + alice.id(), bob.token()).json().get("visible").asBoolean());
        JsonNode hidden = api.get("/api/profiles/" + alice.id(), carol.token()).json();
        assertFalse(hidden.get("visible").asBoolean());
        assertTrue(hidden.get("trips").isNull());

        // aktivita přátel a žebříček
        assertTrue(containsCode(api.get("/api/friends/feed", bob.token()).json(), "countryCode", "jp"));
        assertTrue(containsCode(leaderboardPeople(bob), "username", alice.username()));

        // soukromý profil zmizí i přátelům, veřejný uvidí každý
        api.put("/api/settings/update", alice.token(), settings("cs", false, 30, "PRIVATE"));
        assertFalse(api.get("/api/profiles/" + alice.id(), bob.token()).json().get("visible").asBoolean());
        assertFalse(containsCode(leaderboardPeople(bob), "username", alice.username()));
        api.put("/api/settings/update", alice.token(), settings("cs", false, 30, "PUBLIC"));
        assertTrue(api.get("/api/profiles/" + alice.id(), carol.token()).json().get("visible").asBoolean());
    }

    private JsonNode leaderboardPeople(Traveler who) {
        var people = tools.jackson.databind.json.JsonMapper.builder().build().createArrayNode();
        for (JsonNode entry : api.get("/api/gamification/leaderboard", who.token()).json()) people.add(entry.get("person"));
        return people;
    }

    @Test
    @DisplayName("MS-06 Administrátor: přehled, blokace, historie přihlášení, záznam akcí a běžné používání aplikace")
    void ms06_administration() {
        Traveler admin = registerAdmin("admin");
        Traveler dana = register("dana");
        Traveler erik = register("erik");

        // běžný uživatel do administrace nesmí
        assertEquals(403, api.get("/api/admin/overview", dana.token()).status());
        assertEquals(200, api.get("/api/admin/overview", admin.token()).status());

        // administrátor je zároveň cestovatel
        assertEquals(200, addTrip(admin, "es", "2025-02-01", "2025-02-05", null).status());
        assertEquals(200, api.post("/api/follows/" + dana.id(), admin.token(), "{}").status());

        // blokace: platný token přestane fungovat, přihlášení se odmítne a účet zmizí z hledání
        assertEquals(204, api.post("/api/admin/users/" + dana.id() + "/block", admin.token(), "{}").status());
        assertEquals(401, api.get("/api/visits/my-visits", dana.token()).status());
        ApiClient.Response blockedLogin = login(dana.email(), PASSWORD);
        assertEquals(403, blockedLogin.status());
        assertTrue(blockedLogin.body().contains("blocked"));
        assertEquals(0, api.get("/api/profiles/search?q=" + dana.username(), erik.token()).json().size());
        assertEquals(404, api.get("/api/profiles/" + dana.id(), erik.token()).status());

        // sebe zablokovat nelze
        assertEquals(400, api.post("/api/admin/users/" + admin.id() + "/block", admin.token(), "{}").status());

        assertEquals(204, api.delete("/api/admin/users/" + dana.id() + "/block", admin.token()).status());
        assertEquals(200, login(dana.email(), PASSWORD).status());

        // historie přihlášení zachytí pokus zablokovaného účtu i špatné heslo
        login(erik.email(), "Spatne123");
        JsonNode failed = api.get("/api/admin/logins?failed=true&size=50", admin.token()).json().get("items");
        assertTrue(containsCode(failed, "outcome", "BLOCKED"));
        assertTrue(containsCode(failed, "outcome", "WRONG_PASSWORD"));

        // smazání uživatele a záznam všech zásahů
        assertEquals(200, api.delete("/api/users/" + erik.id(), admin.token()).status());
        assertEquals(401, login(erik.email(), PASSWORD).status());
        JsonNode actions = api.get("/api/admin/actions?size=20", admin.token()).json().get("items");
        assertTrue(containsCode(actions, "action", "BLOCK_USER"));
        assertTrue(containsCode(actions, "action", "UNBLOCK_USER"));
        assertTrue(containsCode(actions, "action", "DELETE_USER"));

        JsonNode overview = api.get("/api/admin/overview", admin.token()).json();
        assertTrue(overview.get("users").asLong() >= 2);
        assertTrue(overview.get("failedLoginsLast7Days").asLong() >= 2);
        assertEquals(30, api.get("/api/admin/activity?days=30", admin.token()).json().size());
    }

    @Test
    @DisplayName("MS-07 Zabezpečení: bez tokenu ani s cizím tokenem se k datům nikdo nedostane, hesla jsou hashovaná")
    void ms07_security() {
        Traveler owner = register("vlastnik");
        Traveler intruder = register("utocnik");
        long tripId = addTrip(owner, "pt", "2025-09-01", "2025-09-05", "Soukromá poznámka").json().get("visit").get("id").asLong();

        assertEquals(401, api.get("/api/visits/my-visits", null).status());
        assertEquals(401, api.get("/api/visits/my-visits", "neplatny.token.xyz").status());

        int foreignUpdate = api.put("/api/visits/" + tripId, intruder.token(),
                Map.of("countryCode", "pt", "arrivalDate", "2025-09-01", "departureDate", "2025-09-05", "note", "hack")).status();
        assertTrue(foreignUpdate == 403 || foreignUpdate == 404, "foreign update must be refused, was " + foreignUpdate);
        assertEquals(0, api.get("/api/visits/my-visits", intruder.token()).json().size());

        // heslo je uložené jako BCrypt hash
        String hash = userRepository.findById(owner.id()).orElseThrow().getPassword();
        assertTrue(hash.startsWith("$2"), "password must be stored as a BCrypt hash");
        assertNotEquals(PASSWORD, hash);

        // duplicitní e-mail a slabé heslo registrace odmítne
        ApiClient.Response duplicate = api.post("/api/users/register", null, Map.of(
                "email", owner.email(), "password", PASSWORD, "username", "duplicita" + owner.id(), "fullName", "X"));
        assertTrue(duplicate.status() >= 400 && duplicate.status() < 500);
        assertEquals(400, api.post("/api/users/register", null, Map.of(
                "email", "slabe" + owner.id() + "@scenario.test", "password", "slabe", "username", "slabe" + owner.id(), "fullName", "X")).status());
        assertEquals(401, login(owner.email(), "Spatne123").status());
    }

    @Test
    @DisplayName("MS-08 Nastavení a účet: jazyk, tmavý režim, cíl, změna hesla a zrušení účtu")
    void ms08_settingsAndAccount() {
        Traveler lucie = register("lucie");

        ApiClient.Response saved = api.put("/api/settings/update", lucie.token(), settings("de", true, 40, "FOLLOWERS"));
        assertEquals(200, saved.status(), saved.body());
        JsonNode current = api.get("/api/settings", lucie.token()).json();
        assertEquals("de", current.get("language").asString());
        assertTrue(current.get("darkModeEnabled").asBoolean());
        assertEquals(40, current.get("travelGoal").asInt());

        // domovská země: platný ISO kód se uloží, neznámý se odmítne, prázdná hodnota ji odebere
        var withHome = new java.util.HashMap<>(settings("de", true, 40, "FOLLOWERS"));
        withHome.put("homeCountry", "cz");
        assertEquals(200, api.put("/api/settings/update", lucie.token(), withHome).status());
        assertEquals("cz", api.get("/api/settings", lucie.token()).json().get("homeCountry").asString());
        withHome.put("homeCountry", "zz");
        assertEquals(400, api.put("/api/settings/update", lucie.token(), withHome).status());
        assertEquals("cz", api.get("/api/settings", lucie.token()).json().get("homeCountry").asString());

        // cíl mimo rozsah 1–195 států se neuloží
        assertEquals(400, api.put("/api/settings/update", lucie.token(), settings("de", true, 500, "FOLLOWERS")).status());

        String newPassword = "NoveHeslo456";
        assertTrue(api.put("/api/account/password", lucie.token(),
                Map.of("currentPassword", "Spatne123", "newPassword", newPassword)).status() >= 400);
        assertEquals(204, api.put("/api/account/password", lucie.token(),
                Map.of("currentPassword", PASSWORD, "newPassword", newPassword)).status());
        assertEquals(401, login(lucie.email(), PASSWORD).status());
        assertEquals(200, login(lucie.email(), newPassword).status());

        assertEquals(204, api.post("/api/account/delete", lucie.token(), Map.of("password", newPassword)).status());
        assertEquals(401, login(lucie.email(), newPassword).status());
    }
}
