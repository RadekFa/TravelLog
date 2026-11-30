package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.validation.StrongPassword; // Vlastní anotace pro validaci hesla
import jakarta.validation.constraints.Email; // Kontrola e-mailového formátu
import jakarta.validation.constraints.NotBlank; // Kontrola, že text není prázdný nebo plný mezer
import jakarta.validation.constraints.Past; // Datum musí ležet v minulosti
import jakarta.validation.constraints.Pattern; // Kontrola hodnoty regulárním výrazem
import jakarta.validation.constraints.Size; // Kontrola délky řetězce
import java.time.LocalDate; // Datový typ pro datum

/**
 * DTO pro přenos dat při registraci nového uživatele.
 * Obsahuje standardní validace frameworku i vlastní robustní pravidla.
 */
public class UserRegistrationDto {

    // Povolené znaky uživatelského jména (bez mezer a diakritiky, aby se dalo snadno vyhledat a sdílet)
    public static final String USERNAME_PATTERN = "^[A-Za-z0-9._-]+$";

    @NotBlank(message = "Email address is required") // Nelze odeslat prázdný email
    @Email(message = "Please provide a valid email address") // Musí obsahovat @ a doménu
    private String email; // Emailová adresa z registračního formuláře

    @NotBlank(message = "Password is required") // Heslo nesmí chybět
    @StrongPassword // Vlastní validační mechanismus pro zajištění bezpečnosti (např. čísla, velká písmena)
    @Size(min = 8, message = "Password must be at least 8 characters long") // Heslo musí mít minimálně 8 znaků
    private String password; // Heslo v čistém textu (zahošuje se až v Service)

    @NotBlank(message = "Username is required") // Přezdívka je povinná
    @Size(min = 3, max = 20, message = "Username must be between 3 and 20 characters") // Omezení délky přezdívky na 3-20 znaků
    @Pattern(regexp = USERNAME_PATTERN, message = "Username may contain only letters, numbers, dots, hyphens and underscores")
    private String username; // Zvolená přezdívka

    @NotBlank(message = "Full name is required") // Jméno a příjmení je povinné
    @Size(max = 100, message = "Full name must be at most 100 characters") // Stejný limit jako při úpravě profilu
    private String fullName; // Celé jméno zadávajícího

    @Past(message = "Birth date must be in the past") // Volitelné datum narození, ale ne v budoucnu
    private LocalDate birthDate;

    @Pattern(regexp = "cs|en|es|de", message = "Unsupported language") // Jazyk, který si návštěvník zvolil před registrací
    private String language; // Volitelné; bez hodnoty se použije angličtina

    // Bezargumentový konstruktor pro Jackson (knihovna, která převádí JSON na objekty)
    public UserRegistrationDto() {}

    // Standardní Gettery a Settery pro čtení a zápis dat z JSONu
    public String getEmail() { return email; }
    public void setEmail(String email) { this.email = email; }

    public String getPassword() { return password; }
    public void setPassword(String password) { this.password = password; }

    public String getUsername() { return username; }
    public void setUsername(String username) { this.username = username; }

    public String getFullName() { return fullName; }
    public void setFullName(String fullName) { this.fullName = fullName; }

    public LocalDate getBirthDate() { return birthDate; }
    public void setBirthDate(LocalDate birthDate) { this.birthDate = birthDate; }

    public String getLanguage() { return language; }
    public void setLanguage(String language) { this.language = language; }
}