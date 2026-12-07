package cz.upa.travellogbackend.scenario;

import cz.upa.travellogbackend.CleanDatabaseConfig;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.service.DemoService;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.boot.test.web.server.LocalServerPort;
import org.springframework.context.annotation.Import;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.context.ActiveProfiles;
import tools.jackson.databind.JsonNode;

import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

/*
demo režim veřejné ukázky; běží nad vlastní databází, aby ukázková data nezasahovala do ostatních scénářů
*/
@SpringBootTest(webEnvironment = SpringBootTest.WebEnvironment.RANDOM_PORT, properties = {
        "spring.datasource.url=${TEST_DEMO_DB_URL:jdbc:mysql://localhost:3306/travel_log_demo_test?createDatabaseIfNotExist=true&serverTimezone=UTC}",
        "app.demo.enabled=true",
        "app.admin.email=spravce@demo.test",
        "app.admin.password=Spravce123!x"
})
@ActiveProfiles("test")
@Import(CleanDatabaseConfig.class)
class DemoModeTest {

    private static final String DEMO_EMAIL = "emma2@travel.com";

    @LocalServerPort
    int port;

    @Autowired
    DemoService demoService;

    @Autowired
    UserRepository userRepository;

    @Autowired
    JdbcTemplate jdbc;

    @Test
    @DisplayName("Demo režim: přihlášení tlačítkem, ukázkoví uživatelé bez hesla, ochrana demo účtu a obnova dat")
    void demoMode() {
        ApiClient api = new ApiClient(port);

        // návštěvník se přihlásí jako demo uživatel bez hesla, účet převezme jeho jazyk a ukáže, že jde o demo
        JsonNode login = api.post("/api/users/demo?language=cs", null, Map.of()).json();
        String token = login.get("token").asString();
        long demoId = login.get("id").asLong();
        assertEquals("emma2", login.get("username").asString());
        assertTrue(api.get("/api/account", token).json().get("demo").asBoolean());
        assertEquals("cs", api.get("/api/settings", token).json().get("language").asString());

        // ukázkoví uživatelé nemají použitelné heslo, administrátor z ukázkových dat zmizel, správce vznikl z proměnných
        assertEquals(0, jdbc.queryForObject("SELECT COUNT(*) FROM users WHERE email LIKE '%@travel.com' AND password <> '!'", Integer.class));
        assertTrue(userRepository.findByEmail("admin@admin.com").isEmpty());
        JsonNode admin = api.post("/api/users/login", null, Map.of("email", "spravce@demo.test", "password", "Spravce123!x")).json();
        assertEquals("ROLE_ADMIN", admin.get("role").asString());
        assertFalse(api.get("/api/account", admin.get("token").asString()).json().get("demo").asBoolean());

        // demo účtu nejde změnit heslo ani ho smazat
        assertEquals(403, api.put("/api/account/password", token, Map.of("currentPassword", "x", "newPassword", "Nove1234!x")).status());
        assertEquals(403, api.post("/api/account/delete", token, Map.of("password", "x")).status());

        // návštěvník demo účet přejmenuje a přidá cestu; obnova vrátí ukázková data
        int trips = tripCount(demoId);
        assertTrue(trips > 0);
        assertEquals(200, api.put("/api/account/profile", token,
                Map.of("fullName", "Někdo jiný", "username", "prejmenovana", "birthDate", "1990-01-01")).status());
        assertEquals(200, api.post("/api/visits/add", token,
                Map.of("countryCode", "is", "arrivalDate", "2025-05-01", "departureDate", "2025-05-05", "note", "Návštěva")).status());
        assertEquals(trips + 1, tripCount(demoId));

        demoService.reset();
        User again = userRepository.findByEmail(DEMO_EMAIL).orElseThrow();
        assertEquals(demoId, again.getId());
        assertEquals("emma2", again.getUsername());
        assertEquals(trips, tripCount(demoId));
        assertTrue(userRepository.findByEmail("admin@admin.com").isEmpty());
        assertTrue(userRepository.findByEmail("spravce@demo.test").isPresent());
    }

    private int tripCount(long userId) {
        return jdbc.queryForObject("SELECT COUNT(*) FROM user_visited_countries WHERE user_id = ?", Integer.class, userId);
    }
}
