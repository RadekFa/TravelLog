package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.validation.StrongPassword;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Past;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/**
 objekty pro správu vlastního účtu (profil, heslo, zrušení účtu)
 e-mail se nemění: slouží k přihlášení a je v přihlašovacím tokenu
 */
public final class AccountDtos {

    private AccountDtos() {}

    // demo = sdílený účet veřejné ukázky (heslo nejde změnit ani účet smazat)
    public record Account(Long id, String email, String username, String fullName, LocalDate birthDate,
                          int registrationYear, String role, boolean demo) {}

    public record ProfileUpdate(
            @NotBlank @Size(max = 100, message = "Full name must be at most 100 characters") String fullName,
            @NotBlank @Size(min = 3, max = 20, message = "Username must be between 3 and 20 characters") String username,
            @Past(message = "Birth date must be in the past") LocalDate birthDate
    ) {}

    public record PasswordChange(
            @NotBlank String currentPassword,
            @NotBlank @StrongPassword String newPassword
    ) {}

    // smazání účtu musí uživatel potvrdit svým heslem
    public record AccountDeletion(@NotBlank String password) {}
}
