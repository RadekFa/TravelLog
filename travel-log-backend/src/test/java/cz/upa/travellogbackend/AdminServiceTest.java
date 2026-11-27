package cz.upa.travellogbackend;

import cz.upa.travellogbackend.model.*;
import cz.upa.travellogbackend.repository.*;
import cz.upa.travellogbackend.service.AchievementService;
import cz.upa.travellogbackend.service.AdminService;
import cz.upa.travellogbackend.service.UserService;
import cz.upa.travellogbackend.storage.FileStorageService;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.anyLong;
import static org.mockito.Mockito.*;

class AdminServiceTest {

    @Mock private UserRepository userRepository;
    @Mock private UserVisitedCountryRepository visitRepository;
    @Mock private TripPhotoRepository photoRepository;
    @Mock private PlannedRouteRepository routeRepository;
    @Mock private FriendshipRepository friendshipRepository;
    @Mock private AdminActionRepository actionRepository;
    @Mock private LoginEventRepository loginRepository;
    @Mock private UserService userService;
    @Mock private AchievementService achievementService;
    @Mock private FileStorageService storage;
    @Mock private FileUrlSigner signer;
    @InjectMocks private AdminService adminService;

    private User admin;
    private User emma;

    private static User user(long id, String username, String role) {
        User user = new User();
        user.setId(id);
        user.setUsername(username);
        user.setEmail(username + "@example.com");
        user.setRole(role);
        return user;
    }

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        admin = user(1, "admin", "ROLE_ADMIN");
        emma = user(3, "emma2", "ROLE_USER");
        for (User u : new User[]{admin, emma}) {
            when(userRepository.findById(u.getId())).thenReturn(Optional.of(u));
            when(userRepository.findByEmail(u.getEmail())).thenReturn(Optional.of(u));
        }
    }

    @Test
    void administratorCannotDeleteOrDemoteThemselves() {
        assertThrows(IllegalArgumentException.class, () -> adminService.deleteUser("admin@example.com", 1L));
        assertThrows(IllegalArgumentException.class, () -> adminService.changeRole("admin@example.com", 1L, "ROLE_USER"));
        verify(userService, never()).deleteUser(anyLong());
        assertEquals("ROLE_ADMIN", admin.getRole());
    }

    @Test
    void blockUser_ShouldBlockTravelerAndRecordAction() {
        adminService.blockUser("admin@example.com", 3L);

        assertNotNull(emma.getBlockedAt());
        verify(actionRepository).save(argThat(a -> a.getAction() == AdminAction.Type.BLOCK_USER && a.getTargetId() == 3L));

        adminService.unblockUser("admin@example.com", 3L);
        assertNull(emma.getBlockedAt());
        verify(actionRepository).save(argThat(a -> a.getAction() == AdminAction.Type.UNBLOCK_USER));
    }

    @Test
    void blockUser_ShouldRefuseAdministrators() {
        // sebe ani jiného administrátora zablokovat nelze (administrátora je nutné nejdřív odebrat z role)
        assertThrows(IllegalArgumentException.class, () -> adminService.blockUser("admin@example.com", 1L));
        emma.setRole("ROLE_ADMIN");
        assertThrows(IllegalArgumentException.class, () -> adminService.blockUser("admin@example.com", 3L));
        assertNull(emma.getBlockedAt());
        verify(actionRepository, never()).save(any());
    }

    @Test
    void changeRole_ShouldAcceptOnlyKnownRoles() {
        assertThrows(IllegalArgumentException.class, () -> adminService.changeRole("admin@example.com", 3L, "ROLE_SUPERUSER"));
        assertEquals("ROLE_USER", emma.getRole());

        adminService.changeRole("admin@example.com", 3L, "ROLE_ADMIN");
        assertEquals("ROLE_ADMIN", emma.getRole());
    }

    @Test
    void deleteUser_ShouldBeRecordedInAuditLog() {
        adminService.deleteUser("admin@example.com", 3L);

        verify(userService).deleteUser(3L);
        ArgumentCaptor<AdminAction> action = ArgumentCaptor.forClass(AdminAction.class);
        verify(actionRepository).save(action.capture());
        assertEquals(AdminAction.Type.DELETE_USER, action.getValue().getAction());
        assertEquals("admin", action.getValue().getAdminUsername());
        assertEquals("emma2", action.getValue().getDetails()); // jméno zůstane čitelné i po smazání účtu
    }

    @Test
    void deletePhoto_ShouldRemovePhotoFileAndRecordAction() {
        Country france = new Country();
        france.setIsoCode("fr");
        UserVisitedCountry visit = new UserVisitedCountry();
        visit.setUser(emma);
        visit.setCountry(france);
        TripPhoto photo = new TripPhoto();
        photo.setFilePath("users/3/trips/7/a.jpg");
        visit.addPhoto(photo);
        when(photoRepository.findById(10L)).thenReturn(Optional.of(photo));

        adminService.deletePhoto("admin@example.com", 10L);

        assertTrue(visit.getPhotos().isEmpty());
        verify(storage).deleteAfterCommit("users/3/trips/7/a.jpg");
        verify(actionRepository).save(any(AdminAction.class));
    }
}
