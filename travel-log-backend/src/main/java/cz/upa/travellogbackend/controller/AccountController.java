package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.AccountDtos;
import cz.upa.travellogbackend.service.AccountService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

// controller pro správu vlastního účtu přihlášeného uživatele
@RestController
@RequestMapping("/api/account")
public class AccountController {

    private final AccountService accountService;

    public AccountController(AccountService accountService) {
        this.accountService = accountService;
    }

    @GetMapping
    public AccountDtos.Account getAccount(Authentication auth) {
        return accountService.getAccount(auth.getName());
    }

    @PutMapping("/profile")
    public AccountDtos.Account updateProfile(@Valid @RequestBody AccountDtos.ProfileUpdate update, Authentication auth) {
        return accountService.updateProfile(auth.getName(), update);
    }

    @PutMapping("/password")
    public ResponseEntity<Void> changePassword(@Valid @RequestBody AccountDtos.PasswordChange change, Authentication auth) {
        accountService.changePassword(auth.getName(), change);
        return ResponseEntity.noContent().build();
    }

    // zrušení účtu (POST, protože tělo s heslem u DELETE nemusí projít všemi proxy)
    @PostMapping("/delete")
    public ResponseEntity<Void> deleteAccount(@Valid @RequestBody AccountDtos.AccountDeletion deletion, Authentication auth) {
        accountService.deleteAccount(auth.getName(), deletion);
        return ResponseEntity.noContent().build();
    }
}
