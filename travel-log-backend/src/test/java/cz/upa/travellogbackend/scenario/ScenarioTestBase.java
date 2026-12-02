package cz.upa.travellogbackend.scenario;

import cz.upa.travellogbackend.CleanDatabaseConfig;
import cz.upa.travellogbackend.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;

import java.util.Map;
import java.util.concurrent.atomic.AtomicInteger;

import static org.junit.jupiter.api.Assertions.assertEquals;

/*
základ modelových scénářů: aplikace běží na náhodném portu nad čistou testovací databází
a scénáře ji ovládají přes REST API jako skutečný klient (registrace, přihlášení, JWT token)
*/
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT)
@ActiveProfiles("test")
@Import(CleanDatabaseConfig.class)
abstract class ScenarioTestBase {

    static final String PASSWORD = "Cestovatel123";
    private static final AtomicInteger SEQUENCE = new AtomicInteger();

    @LocalServerPort
    int port;

    @Autowired
    UserRepository userRepository;

    ApiClient api;

    // přihlášený uživatel scénáře
    record Traveler(long id, String username, String email, String token) {}

    @BeforeEach
    void setUpClient() {
        api = new ApiClient(port);
    }

    // registrace nového cestovatele s jedinečným jménem
    Traveler register(String name) {
        String username = name + SEQUENCE.incrementAndGet();
        String email = username + "@scenario.test";
        ApiClient.Response response = api.post("/api/users/register", null, Map.of(
                "email", email, "password", PASSWORD, "username", username, "fullName", "Scenario " + name, "language", "cs"));
        assertEquals(200, response.status(), response.body());
        JsonNode body = response.json();
        return new Traveler(body.get("id").asLong(), username, email, body.get("token").asString());
    }

    ApiClient.Response login(String email, String password) {
        return api.post("/api/users/login", null, Map.of("email", email, "password", password));
    }

    // administrátor vznikne povýšením běžného účtu přímo v databázi (jako při instalaci systému)
    Traveler registerAdmin(String name) {
        Traveler traveler = register(name);
        var user = userRepository.findById(traveler.id()).orElseThrow();
        user.setRole("ROLE_ADMIN");
        userRepository.save(user);
        // role je součástí tokenu, proto je nutné se přihlásit znovu
        String token = login(traveler.email(), PASSWORD).json().get("token").asString();
        return new Traveler(traveler.id(), traveler.username(), traveler.email(), token);
    }

    // přátelé = vzájemné sledování: oba se sledují a soukromý účet žádost schválí
    void befriend(Traveler a, Traveler b) {
        follow(a, b);
        follow(b, a);
    }

    void follow(Traveler follower, Traveler followed) {
        ApiClient.Response response = api.post("/api/follows/" + followed.id(), follower.token(), "{}");
        assertEquals(200, response.status(), response.body());
        if ("REQUESTED".equals(response.json().get("relation").asString())) {
            assertEquals(200, api.post("/api/follows/requests/" + follower.id() + "/approve", followed.token(), "{}").status());
        }
    }

    ApiClient.Response addTrip(Traveler who, String countryCode, String from, String to, String note) {
        return api.post("/api/visits/add", who.token(), Map.of(
                "countryCode", countryCode, "arrivalDate", from, "departureDate", to, "note", note == null ? "" : note));
    }

    static boolean containsCode(JsonNode array, String field, String value) {
        for (JsonNode item : array) {
            if (value.equals(item.path(field).asString())) return true;
        }
        return false;
    }

    static boolean isUnlocked(JsonNode achievements, String code) {
        for (JsonNode a : achievements) {
            if (code.equals(a.path("code").asString())) return a.path("unlocked").asBoolean();
        }
        throw new AssertionError("Unknown achievement " + code);
    }
}
