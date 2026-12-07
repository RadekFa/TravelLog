package cz.upa.travellogbackend;

import cz.upa.travellogbackend.dto.AccountDtos;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.service.AccountService;
import cz.upa.travellogbackend.service.DemoService;
import org.springframework.beans.factory.ObjectProvider;
import cz.upa.travellogbackend.service.UserService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.time.LocalDate;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class AccountServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private UserService userService;
    @Mock private PasswordEncoder passwordEncoder;
    // demo režim je vypnutý (getIfAvailable vrací null)
    @Mock private ObjectProvider<DemoService> demo;
    @InjectMocks private AccountService accountService;

    private User jana;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        jana = new User();
        jana.setId(5L);
        jana.setEmail("jana@example.com");
        jana.setUsername("jana");
        jana.setPassword("hash");
        when(userRepository.findByEmail("jana@example.com")).thenReturn(Optional.of(jana));
        when(passwordEncoder.matches("Correct123", "hash")).thenReturn(true);
    }

    @Test
    void updateProfile_ShouldRejectUsernameOfAnotherUser() {
        when(userRepository.existsByUsernameIgnoreCase("emma2")).thenReturn(true);
        var update = new AccountDtos.ProfileUpdate("Jana Nováková", "emma2", null);
        assertThrows(IllegalArgumentException.class, () -> accountService.updateProfile("jana@example.com", update));
        assertEquals("jana", jana.getUsername());
    }

    @Test
    void updateProfile_ShouldAllowChangingCaseOfOwnUsername() {
        when(userRepository.existsByUsernameIgnoreCase("Jana")).thenReturn(true); // obsazené jen samotnou Janou
        var result = accountService.updateProfile("jana@example.com",
                new AccountDtos.ProfileUpdate(" Jana Nováková ", "Jana", LocalDate.of(1999, 3, 14)));
        assertEquals("Jana", result.username());
        assertEquals("Jana Nováková", result.fullName());
        assertEquals(LocalDate.of(1999, 3, 14), jana.getBirthDate());
    }

    @Test
    void changePassword_ShouldRequireCurrentPassword() {
        assertThrows(IllegalArgumentException.class, () ->
                accountService.changePassword("jana@example.com", new AccountDtos.PasswordChange("Wrong123", "NewPass123")));
        verify(passwordEncoder, never()).encode(anyString());
    }

    @Test
    void changePassword_ShouldStoreEncodedNewPassword() {
        when(passwordEncoder.encode("NewPass123")).thenReturn("newHash");
        accountService.changePassword("jana@example.com", new AccountDtos.PasswordChange("Correct123", "NewPass123"));
        assertEquals("newHash", jana.getPassword());
    }

    @Test
    void deleteAccount_ShouldRequirePassword() {
        assertThrows(IllegalArgumentException.class, () ->
                accountService.deleteAccount("jana@example.com", new AccountDtos.AccountDeletion("Wrong123")));
        verify(userService, never()).deleteUser(anyLong());

        accountService.deleteAccount("jana@example.com", new AccountDtos.AccountDeletion("Correct123"));
        verify(userService).deleteUser(5L);
    }

    @Test
    void deleteAccount_ShouldNotLetAdministratorDeleteOwnAccount() {
        jana.setRole("ROLE_ADMIN");
        assertThrows(IllegalArgumentException.class, () ->
                accountService.deleteAccount("jana@example.com", new AccountDtos.AccountDeletion("Correct123")));
        verify(userService, never()).deleteUser(anyLong());
    }
}
