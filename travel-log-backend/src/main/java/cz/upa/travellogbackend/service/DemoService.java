package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.boot.autoconfigure.condition.ConditionalOnProperty;
import org.springframework.core.annotation.Order;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.ClassPathResource;
import org.springframework.core.io.support.EncodedResource;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.jdbc.datasource.DataSourceUtils;
import org.springframework.jdbc.datasource.init.ScriptUtils;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.support.TransactionTemplate;

import javax.sql.DataSource;
import java.io.IOException;
import java.io.UncheckedIOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.regex.Pattern;

/*
demo režim veřejné ukázky (app.demo.enabled=true; ve vývoji a v testech je vypnutý)
- nahraje ukázková data z db/demo; otisky hesel ukázkových uživatelů nahradí hodnotou, které žádné heslo nevyhoví,
  takže se nikdo z nich nepřihlásí heslem, a administrátory z ukázkových dat smaže (správce zakládá AdminBootstrap)
- návštěvník se přihlásí tlačítkem jako demo uživatel (app.demo.email); heslo mu změnit ani účet smazat nejde
- obnova: demo uživatel se smaže i se vším, co v ukázce vytvořil, a ukázková data se nahrají znovu;
  běží každou noc a při startu (na hostingu, který při uspání maže disk, by jinak zůstaly odkazy na smazané fotky)
*/
@Service
@Order(1)
@ConditionalOnProperty(name = "app.demo.enabled", havingValue = "true")
public class DemoService implements ApplicationRunner {

    private static final Logger logger = LoggerFactory.getLogger(DemoService.class);

    static final String SEED = "db/demo/R__demo_data.sql";
    // není to platný otisk BCrypt, ověření hesla proti němu vždy selže
    static final String NO_LOGIN = "!";
    private static final List<String> LANGUAGES = List.of("cs", "en", "es", "de");
    private static final Pattern BCRYPT_HASH = Pattern.compile("'\\$2[aby]?\\$\\d{2}\\$[./A-Za-z0-9]{53}'");

    private final DataSource dataSource;
    private final UserRepository userRepository;
    private final UserService userService;
    private final TransactionTemplate transaction;
    private final String demoEmail;
    private final String seedScript;

    public DemoService(DataSource dataSource, UserRepository userRepository, UserService userService, TransactionTemplate transaction,
                       @Value("${app.demo.email:emma2@travel.com}") String demoEmail) {
        this.dataSource = dataSource;
        this.userRepository = userRepository;
        this.userService = userService;
        this.transaction = transaction;
        this.demoEmail = demoEmail;
        this.seedScript = withoutPasswords(readSeed());
    }

    @Override
    public void run(ApplicationArguments args) {
        reset();
    }

    // celá obnova v jedné transakci: návštěvník nikdy neuvidí napůl smazaná data
    @Scheduled(cron = "${app.demo.reset-cron:0 0 4 * * *}", zone = "${app.demo.reset-zone:Europe/Prague}")
    public void reset() {
        transaction.executeWithoutResult(status -> {
            userRepository.findByEmail(demoEmail).ifPresent(user -> {
                userService.deleteUser(user.getId());
                // smazání musí v DB proběhnout dřív, než skript vloží uživatele se stejným id
                userRepository.flush();
            });
            ScriptUtils.executeSqlScript(DataSourceUtils.getConnection(dataSource),
                    new EncodedResource(new ByteArrayResource(seedScript.getBytes(StandardCharsets.UTF_8)), StandardCharsets.UTF_8));
            int admins = new JdbcTemplate(dataSource)
                    .update("DELETE FROM users WHERE role = 'ROLE_ADMIN' AND password = ?", NO_LOGIN);
            if (admins > 0) logger.info("Removed {} administrator account(s) from the demo data", admins);
        });
        if (userRepository.findByEmail(demoEmail).isEmpty()) {
            logger.error("Demo user {} is missing after loading the demo data", demoEmail);
        } else {
            logger.info("Demo data loaded, demo user {}", demoEmail);
        }
    }

    public User demoUser() {
        return userRepository.findByEmail(demoEmail).orElseThrow(() -> new NotFoundException("Demo user not found"));
    }

    // návštěvník pokračuje v jazyce, který si zvolil na úvodní stránce (demo účet je sdílený, platí poslední volba)
    public User login(String language) {
        return transaction.execute(status -> {
            User user = demoUser();
            if (language != null && LANGUAGES.contains(language) && user.getSettings() != null) {
                user.getSettings().setLanguage(language);
            }
            return user;
        });
    }

    public boolean isDemoUser(User user) {
        return demoEmail.equalsIgnoreCase(user.getEmail());
    }

    // otisky hesel ze skriptu nahradí nepoužitelnou hodnotou (heslo vývojových účtů na veřejnou ukázku nepatří)
    static String withoutPasswords(String script) {
        return BCRYPT_HASH.matcher(script).replaceAll("'" + NO_LOGIN + "'");
    }

    private static String readSeed() {
        try {
            return new ClassPathResource(SEED).getContentAsString(StandardCharsets.UTF_8);
        } catch (IOException e) {
            throw new UncheckedIOException("Cannot read demo data " + SEED, e);
        }
    }
}
