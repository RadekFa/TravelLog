package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AccountDtos;
import cz.upa.travellogbackend.exception.ForbiddenException;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.ObjectProvider;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/*
servisní vrstva pro správu vlastního účtu přihlášeného uživatele
změna hesla i zrušení účtu vyžadují ověření současným heslem
zrušení účtu smaže všechna data uživatele včetně fotek (viz UserService.deleteUser)
*/
@Service
public class AccountService {

    private static final Logger logger = LoggerFactory.getLogger(AccountService.class);

    private final UserRepository userRepository;
    private final UserService userService;
    private final PasswordEncoder passwordEncoder;
    private final ObjectProvider<DemoService> demo;

    public AccountService(UserRepository userRepository, UserService userService, PasswordEncoder passwordEncoder,
                          ObjectProvider<DemoService> demo) {
        this.userRepository = userRepository;
        this.userService = userService;
        this.passwordEncoder = passwordEncoder;
        this.demo = demo;
    }

    @Transactional(readOnly = true)
    public AccountDtos.Account getAccount(String email) {
        return toDto(findUser(email));
    }

    @Transactional
    public AccountDtos.Account updateProfile(String email, AccountDtos.ProfileUpdate update) {
        User user = findUser(email);
        String username = update.username().strip();
        if (!username.equalsIgnoreCase(user.getUsername()) && userRepository.existsByUsernameIgnoreCase(username)) {
            throw new IllegalArgumentException("Username is already taken!");
        }
        user.setUsername(username);
        user.setFullName(update.fullName().strip());
        user.setBirthDate(update.birthDate());
        return toDto(user);
    }

    @Transactional
    public void changePassword(String email, AccountDtos.PasswordChange change) {
        User user = findUser(email);
        requireNotDemo(user);
        verifyPassword(user, change.currentPassword());
        user.setPassword(passwordEncoder.encode(change.newPassword()));
        logger.info("User {} changed their password", user.getId());
    }

    @Transactional
    public void deleteAccount(String email, AccountDtos.AccountDeletion deletion) {
        User user = findUser(email);
        requireNotDemo(user);
        verifyPassword(user, deletion.password());
        if ("ROLE_ADMIN".equals(user.getRole())) {
            // administrátorský účet ruší jiný administrátor, aby systém nezůstal bez správce
            throw new IllegalArgumentException("Administrator accounts cannot be deleted by their owner");
        }
        userService.deleteUser(user.getId());
        logger.info("User {} deleted their account", user.getId());
    }

    // sdílený demo účet si návštěvník nesmí přivlastnit ani ho ostatním smazat
    private void requireNotDemo(User user) {
        if (isDemo(user)) throw new ForbiddenException("Not available in the demo account");
    }

    private boolean isDemo(User user) {
        DemoService demoService = demo.getIfAvailable();
        return demoService != null && demoService.isDemoUser(user);
    }

    private void verifyPassword(User user, String password) {
        if (!passwordEncoder.matches(password, user.getPassword())) {
            throw new IllegalArgumentException("Current password is incorrect");
        }
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException("User not found"));
    }

    private AccountDtos.Account toDto(User user) {
        return new AccountDtos.Account(user.getId(), user.getEmail(), user.getUsername(), user.getFullName(),
                user.getBirthDate(), user.getRegistrationYear(), user.getRole(), isDemo(user));
    }
}
