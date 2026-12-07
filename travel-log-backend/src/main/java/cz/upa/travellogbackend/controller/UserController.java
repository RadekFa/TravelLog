package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.AdminDtos; // DTO administrace
import cz.upa.travellogbackend.dto.UserRegistrationDto; // Import DTO
import cz.upa.travellogbackend.service.AdminService; // Správa uživatelů se záznamem akcí
import cz.upa.travellogbackend.service.DemoService; // Demo účet veřejné ukázky
import org.springframework.beans.factory.ObjectProvider; // Volitelná služba (demo režim)
import cz.upa.travellogbackend.model.LoginEvent; // Výsledek pokusu o přihlášení
import cz.upa.travellogbackend.model.User; // Import entity
import cz.upa.travellogbackend.security.JwtUtils; // Třída pro generování tokenů
import cz.upa.travellogbackend.service.LoginHistoryService; // Historie přihlášení
import cz.upa.travellogbackend.service.UserService; // Import servisní vrstvy
import jakarta.servlet.http.HttpServletRequest; // IP adresa a prohlížeč pro historii přihlášení
import jakarta.validation.Valid; // Anotace pro spuštění validace nad objektem
import org.slf4j.Logger; // Rozhraní pro logování
import org.slf4j.LoggerFactory; // Třída pro získání loggeru
import org.springframework.http.ResponseEntity; // Třída tvořící plnohodnotnou HTTP odpověď
import org.springframework.security.access.prepost.PreAuthorize; // Anotace pro autorizaci rolí
import org.springframework.security.crypto.password.PasswordEncoder; // Nástroj na hesla
import org.springframework.web.bind.annotation.*; // Veškeré webové/REST anotace

import java.security.Principal; // Přihlášený administrátor
import java.util.LinkedHashMap; // Mapa se zachovaným pořadím klíčů
import java.util.Optional; // Výsledek hledání uživatele
import java.util.Map; // Rozhraní mapy

/**
 * Controller vrstva obsluhující požadavky klienta týkající se správy uživatelů.
 * Implementuje principy vícevrstvé architektury předáváním business logiky Service vrstvě.
 */
@RestController // Značí, že jde o Controller a automaticky mapuje návratové hodnoty do JSON (ResponseBody)
@RequestMapping("/api/users") // Všechny endpointy v této třídě začínají na této URL
public class UserController {

    // Vytvoření loggeru pro zaznamenávání událostí (vypisují se do konzole/souboru)
    private static final Logger logger = LoggerFactory.getLogger(UserController.class);

    private final UserService userService; // Odkaz na business logiku
    private final PasswordEncoder passwordEncoder; // Odkaz na kryptování
    private final JwtUtils jwtUtils; // Odkaz na generátor tokenů
    private final AdminService adminService; // Zásahy administrátora do uživatelských účtů
    private final LoginHistoryService loginHistory; // Záznam pokusů o přihlášení
    private final ObjectProvider<DemoService> demo; // Jen s app.demo.enabled=true

    /**
     * Konstruktor pro Dependency Injection bez využití Lomboku.
     */
    public UserController(UserService userService,
                          PasswordEncoder passwordEncoder, JwtUtils jwtUtils, AdminService adminService,
                          LoginHistoryService loginHistory, ObjectProvider<DemoService> demo) {
        this.userService = userService; // Nastavení služby
        this.passwordEncoder = passwordEncoder; // Nastavení encoderu
        this.jwtUtils = jwtUtils; // Nastavení utility pro JWT
        this.adminService = adminService; // Nastavení služby administrace
        this.loginHistory = loginHistory;
        this.demo = demo;
    }

    @PostMapping("/login") // Očekává HTTP POST požadavek na /api/users/login
    public ResponseEntity<?> loginUser(@RequestBody User loginData, HttpServletRequest request) {
        logger.info("Login attempt for user: {}", loginData.getEmail());

        Optional<User> found = userService.findByEmail(loginData.getEmail());
        if (found.isEmpty()) {
            logger.warn("User not found: {}", loginData.getEmail());
            // Stejná odpověď jako u špatného hesla, aby nešlo zjistit, které e-maily jsou registrované
            return ResponseEntity.status(401).body("Invalid email or password.");
        }

        User user = found.get();
        if (!passwordEncoder.matches(loginData.getPassword(), user.getPassword())) {
            logger.warn("Invalid password attempt for user: {}", loginData.getEmail());
            loginHistory.record(user, LoginEvent.Outcome.WRONG_PASSWORD, request);
            return ResponseEntity.status(401).body("Invalid email or password.");
        }

        // zablokovaný účet se dozví důvod až po zadání správného hesla
        if (user.isBlocked()) {
            logger.warn("Blocked user tried to log in: {}", user.getEmail());
            loginHistory.record(user, LoginEvent.Outcome.BLOCKED, request);
            return ResponseEntity.status(403).body("Account is blocked.");
        }

        loginHistory.record(user, LoginEvent.Outcome.SUCCESS, request);
        logger.info("Login successful for user: {}", user.getEmail());
        return ResponseEntity.ok(loginBody(user));
    }

    // přihlášení do veřejné ukázky bez hesla (tlačítko „Vyzkoušet demo“); mimo demo režim neexistuje
    @PostMapping("/demo")
    public ResponseEntity<?> loginDemo(@RequestParam(required = false) String language, HttpServletRequest request) {
        DemoService demoService = demo.getIfAvailable();
        if (demoService == null) {
            return ResponseEntity.notFound().build();
        }
        User user = demoService.login(language);
        loginHistory.record(user, LoginEvent.Outcome.SUCCESS, request);
        return ResponseEntity.ok(loginBody(user));
    }

    // odpověď po přihlášení: token a údaje pro frontend
    private Map<String, Object> loginBody(User user) {
        // Map.of nepřipouští null, celé jméno ale může chybět
        Map<String, Object> body = new LinkedHashMap<>();
        body.put("token", jwtUtils.generateToken(user.getEmail(), user.getRole())); // Předání tokenu pro budoucí požadavky
        body.put("id", user.getId()); // ID pro rozpoznání vlastního účtu ve frontendu
        body.put("email", user.getEmail());
        body.put("role", user.getRole()); // Zjištění práv ve frontendu
        body.put("username", user.getUsername()); // Jméno pro zobrazení v UI
        body.put("fullName", user.getFullName() != null ? user.getFullName() : "");
        body.put("registrationYear", user.getRegistrationYear());
        return body;
    }

    @PostMapping("/register") // Očekává HTTP POST požadavek na /api/users/register
    public ResponseEntity<?> registerUser(@Valid @RequestBody UserRegistrationDto regDto) { // @Valid spustí validace definované v DTO (např. @StrongPassword)
        logger.info("Registration request for email: {}", regDto.getEmail()); // Log pokusu o registraci

        // Zde byl dříve try-catch blok. Nyní je smazán, protože případné výjimky
        // (např. "Email is already taken!") propadnou a automaticky je odchytí náš nový GlobalExceptionHandler.

        User savedUser = userService.registerUser(regDto); // Pokusí se zaregistrovat přes službu (uložit do DB)
        String token = jwtUtils.generateToken(savedUser.getEmail(), savedUser.getRole()); // Okamžitě mu vygeneruje JWT token

        // Vrací HTTP 200 a úspěšná data (uživatel je po registraci rovnou přihlášen)
        return ResponseEntity.ok(Map.of(
                "token", token,
                "id", savedUser.getId(),
                "email", savedUser.getEmail(),
                "role", savedUser.getRole(),
                "username", savedUser.getUsername(),
                "registrationYear", savedUser.getRegistrationYear()
        ));
    }

    // Veřejná kontrola, zda je uživatelské jméno volné (registrační formulář ji volá při psaní)
    @GetMapping("/username-available")
    public Map<String, Boolean> usernameAvailable(@RequestParam String username) {
        return Map.of("available", userService.isUsernameAvailable(username));
    }

    @DeleteMapping("/{id}") // DELETE požadavek s ID v adrese (např. /api/users/5)
    @PreAuthorize("hasRole('ADMIN')") // Funkce smazání vyhrazena pro administrátora
    public ResponseEntity<?> deleteUser(@PathVariable Long id, Principal principal) { // @PathVariable získá ID z adresy URL
        // AdminService ověří, že admin nemaže sám sebe, a zapíše akci do záznamu akcí administrátorů
        adminService.deleteUser(principal.getName(), id);
        return ResponseEntity.ok(Map.of("message", "User deleted")); // Vrátí zprávu s kódem 200
    }

    @PutMapping("/{id}/role") // PUT požadavek (update) zaměřený na změnu role
    @PreAuthorize("hasRole('ADMIN')") // Pouze admin může povýšit jiného uživatele
    public ResponseEntity<?> updateUserRole(@PathVariable Long id, @RequestBody AdminDtos.RoleChange payload, Principal principal) {
        // povolené jsou jen role ROLE_USER a ROLE_ADMIN; změna se zapíše do záznamu akcí
        adminService.changeRole(principal.getName(), id, payload.role());
        return ResponseEntity.ok(Map.of("message", "Role updated")); // Vrátí HTTP 200
    }
}