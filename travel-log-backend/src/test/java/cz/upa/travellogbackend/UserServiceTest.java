package cz.upa.travellogbackend;

import cz.upa.travellogbackend.dto.UserRegistrationDto;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.service.UserService;
import cz.upa.travellogbackend.storage.FileStorageService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class UserServiceTest {

    @Mock
    private UserRepository userRepository;

    @Mock
    private PasswordEncoder passwordEncoder;

    @Mock
    private FileStorageService storage;

    @InjectMocks
    private UserService userService;

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
    }

    @Test
    void registerUser_ShouldSaveUserWithEncodedPassword() {
        UserRegistrationDto dto = new UserRegistrationDto();
        dto.setEmail("karel@example.com");
        dto.setPassword("Secret123");
        dto.setFullName("Karel Novák");

        when(userRepository.findByEmail(anyString())).thenReturn(Optional.empty());
        when(passwordEncoder.encode(anyString())).thenReturn("encoded_password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        // Act (Akce)
        User result = userService.registerUser(dto);

        // Assert (Ověření výsledků)
        assertNotNull(result);
        assertEquals("encoded_password", result.getPassword());
        assertEquals("karel@example.com", result.getEmail());
        verify(userRepository, times(1)).save(any(User.class));
    }

    @Test
    void registerUser_ShouldNormalizeEmailAndNames() {
        UserRegistrationDto dto = new UserRegistrationDto();
        dto.setEmail("  Karel.Novak@Example.COM ");
        dto.setPassword("Secret123");
        dto.setUsername(" karel_n ");
        dto.setFullName(" Karel Novák ");

        when(userRepository.findByEmail("karel.novak@example.com")).thenReturn(Optional.empty());
        when(passwordEncoder.encode(anyString())).thenReturn("encoded_password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        User result = userService.registerUser(dto);

        assertEquals("karel.novak@example.com", result.getEmail());
        assertEquals("karel_n", result.getUsername());
        assertEquals("Karel Novák", result.getFullName());
        verify(userRepository).existsByUsernameIgnoreCase("karel_n");
    }

    @Test
    void isUsernameAvailable_ShouldCheckFormatAndExistingUsers() {
        when(userRepository.existsByUsernameIgnoreCase("taken")).thenReturn(true);

        assertTrue(userService.isUsernameAvailable(" free.user "));
        assertFalse(userService.isUsernameAvailable("taken"));
        assertFalse(userService.isUsernameAvailable("ab"));
        assertFalse(userService.isUsernameAvailable("with space"));
        assertFalse(userService.isUsernameAvailable("příliš"));
        assertFalse(userService.isUsernameAvailable(null));
    }

    @Test
    void registerUser_ShouldUseLanguageChosenBeforeRegistration() {
        UserRegistrationDto dto = new UserRegistrationDto();
        dto.setEmail("jana@example.com");
        dto.setPassword("Secret123");
        dto.setLanguage("cs");

        when(userRepository.findByEmail(anyString())).thenReturn(Optional.empty());
        when(passwordEncoder.encode(anyString())).thenReturn("encoded_password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        User result = userService.registerUser(dto);

        assertEquals("cs", result.getSettings().getLanguage());
    }

    @Test
    void registerUser_ShouldDefaultToEnglish_WhenNoLanguageGiven() {
        UserRegistrationDto dto = new UserRegistrationDto();
        dto.setEmail("john@example.com");
        dto.setPassword("Secret123");

        when(userRepository.findByEmail(anyString())).thenReturn(Optional.empty());
        when(passwordEncoder.encode(anyString())).thenReturn("encoded_password");
        when(userRepository.save(any(User.class))).thenAnswer(invocation -> invocation.getArgument(0));

        User result = userService.registerUser(dto);

        assertEquals("en", result.getSettings().getLanguage());
    }

    @Test
    void registerUser_ShouldThrowException_WhenEmailExists() {
        // Arrange
        UserRegistrationDto dto = new UserRegistrationDto();
        dto.setEmail("existing@example.com");

        when(userRepository.findByEmail("existing@example.com")).thenReturn(Optional.of(new User()));

        // Act & Assert
        assertThrows(RuntimeException.class, () -> userService.registerUser(dto));
        verify(userRepository, never()).save(any(User.class));
    }
}