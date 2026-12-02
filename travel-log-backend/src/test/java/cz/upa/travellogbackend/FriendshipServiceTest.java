package cz.upa.travellogbackend;

import cz.upa.travellogbackend.exception.ForbiddenException;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.Friendship;
import cz.upa.travellogbackend.model.FriendshipStatus;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.FriendshipRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.service.AchievementService;
import cz.upa.travellogbackend.service.FriendshipService;
import cz.upa.travellogbackend.service.PeopleMapper;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class FriendshipServiceTest {

    @Mock
    private FriendshipRepository friendshipRepository;

    @Mock
    private UserRepository userRepository;

    @Mock
    private PeopleMapper people;

    @Mock
    private AchievementService achievementService;

    @InjectMocks
    private FriendshipService friendshipService;

    private User alice;
    private User bob;
    private User carol;

    private static User user(long id, String email) {
        User user = new User();
        user.setId(id);
        user.setEmail(email);
        user.setUsername(email.substring(0, email.indexOf('@')));
        return user;
    }

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        alice = user(1, "alice@example.com");
        bob = user(2, "bob@example.com");
        carol = user(3, "carol@example.com");
        for (User u : new User[]{alice, bob, carol}) {
            when(userRepository.findByEmail(u.getEmail())).thenReturn(Optional.of(u));
            when(userRepository.findById(u.getId())).thenReturn(Optional.of(u));
        }
    }

    @Test
    void sendRequest_ShouldCreatePendingRequest() {
        when(friendshipRepository.findBetween(1L, 2L)).thenReturn(Optional.empty());

        friendshipService.sendRequest("alice@example.com", 2L);

        verify(friendshipRepository).save(argThat(f ->
                f.getRequester() == alice && f.getAddressee() == bob && f.getStatus() == FriendshipStatus.PENDING));
    }

    @Test
    void sendRequest_ShouldRejectRequestToYourself() {
        assertThrows(IllegalArgumentException.class, () -> friendshipService.sendRequest("alice@example.com", 1L));
        verify(friendshipRepository, never()).save(any());
    }

    @Test
    void sendRequest_ShouldRejectBlockedAccount() {
        bob.setBlockedAt(java.time.LocalDateTime.now());
        assertThrows(NotFoundException.class, () -> friendshipService.sendRequest("alice@example.com", 2L));
        verify(friendshipRepository, never()).save(any());
    }

    @Test
    void sendRequest_AdministratorIsRegularTraveler() {
        bob.setRole("ROLE_ADMIN");
        when(friendshipRepository.findBetween(1L, 2L)).thenReturn(Optional.empty());

        friendshipService.sendRequest("alice@example.com", 2L);

        verify(friendshipRepository).save(argThat(f -> f.getAddressee() == bob));
    }

    @Test
    void sendRequest_ShouldAcceptReciprocalRequest() {
        Friendship fromBob = new Friendship(bob, alice);
        when(friendshipRepository.findBetween(1L, 2L)).thenReturn(Optional.of(fromBob));

        friendshipService.sendRequest("alice@example.com", 2L);

        assertEquals(FriendshipStatus.ACCEPTED, fromBob.getStatus());
        assertNotNull(fromBob.getAcceptedAt());
        verify(friendshipRepository, never()).save(any());
        // nové přátelství se počítá do úspěchů obou stran
        verify(achievementService).syncAchievements(alice);
        verify(achievementService).syncAchievements(bob);
    }

    @Test
    void sendRequest_RepeatedRequest_ShouldChangeNothing() {
        Friendship fromAlice = new Friendship(alice, bob);
        when(friendshipRepository.findBetween(1L, 2L)).thenReturn(Optional.of(fromAlice));

        friendshipService.sendRequest("alice@example.com", 2L);

        assertEquals(FriendshipStatus.PENDING, fromAlice.getStatus());
        verify(friendshipRepository, never()).save(any());
    }

    @Test
    void acceptRequest_ShouldBeAllowedOnlyForRecipient() {
        Friendship fromAlice = new Friendship(alice, bob);
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(fromAlice));

        assertThrows(ForbiddenException.class, () -> friendshipService.acceptRequest("alice@example.com", 10L));
        assertEquals(FriendshipStatus.PENDING, fromAlice.getStatus());

        friendshipService.acceptRequest("bob@example.com", 10L);
        assertEquals(FriendshipStatus.ACCEPTED, fromAlice.getStatus());
    }

    @Test
    void deleteRequest_ShouldRejectUserOutsideTheRequest() {
        Friendship fromAlice = new Friendship(alice, bob);
        when(friendshipRepository.findById(10L)).thenReturn(Optional.of(fromAlice));

        assertThrows(ForbiddenException.class, () -> friendshipService.deleteRequest("carol@example.com", 10L));
        verify(friendshipRepository, never()).delete(any());

        friendshipService.deleteRequest("alice@example.com", 10L); // odesílatel žádost zruší
        verify(friendshipRepository).delete(fromAlice);
    }

    @Test
    void removeFriend_ShouldFailWhenAliceDoesNotFollowBob() {
        // bob sleduje alici, ona jeho ne – „přestat sledovat“ nemá co zrušit
        when(friendshipRepository.findBetween(1L, 2L)).thenReturn(Optional.of(new Friendship(bob, alice)));
        assertThrows(NotFoundException.class, () -> friendshipService.removeFriend("alice@example.com", 2L));
        when(friendshipRepository.findBetween(1L, 2L)).thenReturn(Optional.empty());
        assertThrows(NotFoundException.class, () -> friendshipService.removeFriend("alice@example.com", 2L));
    }

    @Test
    void removeFriend_UnfollowsOneWayAndKeepsFollowBackOfFriend() {
        Friendship follow = new Friendship(alice, bob);
        when(friendshipRepository.findBetween(1L, 2L)).thenReturn(Optional.of(follow));
        friendshipService.removeFriend("alice@example.com", 2L);
        verify(friendshipRepository).delete(follow);

        // přátelé: po zrušení sledování alicí dál sleduje bob alici
        Friendship friends = new Friendship(alice, bob);
        friends.accept();
        when(friendshipRepository.findBetween(1L, 2L)).thenReturn(Optional.of(friends));
        friendshipService.removeFriend("alice@example.com", 2L);
        assertEquals(FriendshipStatus.PENDING, friends.getStatus());
        assertEquals(bob, friends.getRequester());
        assertEquals(alice, friends.getAddressee());
        verify(friendshipRepository, never()).delete(friends);
    }
}
