package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.UserRegistrationDto;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.boot.ApplicationArguments;
import org.springframework.boot.ApplicationRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

/*
první administrátor nové instance (produkce bez demo dat nemá jinak žádného správce)
- vznikne při startu z proměnných ADMIN_EMAIL a ADMIN_PASSWORD, jen pokud účet s tím e-mailem ještě neexistuje
- heslo se pak mění v aplikaci; proměnné ho už nepřepíšou
- běží po DemoService, která administrátory z ukázkových dat maže
*/
@Component
@Order(2)
public class AdminBootstrap implements ApplicationRunner {

    private static final Logger logger = LoggerFactory.getLogger(AdminBootstrap.class);

    private final UserRepository userRepository;
    private final UserService userService;
    private final String email;
    private final String password;
    private final String username;

    public AdminBootstrap(UserRepository userRepository, UserService userService,
                          @Value("${app.admin.email:}") String email,
                          @Value("${app.admin.password:}") String password,
                          @Value("${app.admin.username:admin}") String username) {
        this.userRepository = userRepository;
        this.userService = userService;
        this.email = email.strip();
        this.password = password;
        this.username = username.strip();
    }

    @Override
    @Transactional
    public void run(ApplicationArguments args) {
        if (email.isEmpty() || password.isEmpty() || userRepository.findByEmail(email.toLowerCase(java.util.Locale.ROOT)).isPresent()) {
            return;
        }
        UserRegistrationDto registration = new UserRegistrationDto();
        registration.setEmail(email);
        registration.setPassword(password);
        registration.setUsername(username);
        registration.setFullName("Administrator");
        User admin = userService.registerUser(registration);
        admin.setRole("ROLE_ADMIN");
        logger.info("Created administrator account {}", admin.getEmail());
    }
}
