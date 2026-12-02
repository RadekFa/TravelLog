package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.FriendRequestsDto;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.exception.ForbiddenException;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.Friendship;
import cz.upa.travellogbackend.model.FriendshipStatus;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.FriendshipRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.Comparator;
import java.util.List;
import java.util.function.Function;
import java.util.stream.IntStream;

/*
servisní vrstva pro přátelství mezi cestovateli
žádost o přátelství čeká na přijetí adresátem; odmítnutí nebo zrušení žádost smaže
pokud si dva uživatelé pošlou žádost navzájem, druhá žádost tu první rovnou přijme
opakované odeslání stejné žádosti nic nezmění (operace je idempotentní)
*/
@Service
public class FriendshipService {

    private static final Logger logger = LoggerFactory.getLogger(FriendshipService.class);

    private final FriendshipRepository friendshipRepository;
    private final UserRepository userRepository;
    private final PeopleMapper people;
    private final AchievementService achievementService;

    public FriendshipService(FriendshipRepository friendshipRepository, UserRepository userRepository, PeopleMapper people,
                             AchievementService achievementService) {
        this.friendshipRepository = friendshipRepository;
        this.userRepository = userRepository;
        this.people = people;
        this.achievementService = achievementService;
    }

    @Transactional
    public PersonDto sendRequest(String email, Long targetUserId) {
        User me = findUser(email);
        if (me.getId().equals(targetUserId)) {
            throw new IllegalArgumentException("You cannot send a friend request to yourself");
        }
        User target = findTraveler(targetUserId);
        // mezi zablokovanými uživateli žádost nejde (důvod se druhé straně neprozrazuje)
        if (people.isBlockedBetween(me, target)) {
            throw new IllegalArgumentException("Friend request is not possible");
        }

        friendshipRepository.findBetween(me.getId(), target.getId()).ifPresentOrElse(existing -> {
            // druhá strana už žádost poslala: naše žádost ji přijme
            if (existing.getStatus() == FriendshipStatus.PENDING && existing.getAddressee().getId().equals(me.getId())) {
                existing.accept();
                syncBoth(me, target);
                logger.info("Friend request {} accepted by reciprocal request", existing.getId());
            }
        }, () -> {
            friendshipRepository.save(new Friendship(me, target));
            logger.info("User {} sent a friend request to user {}", me.getId(), target.getId());
        });
        return people.toPerson(me, target);
    }

    @Transactional
    public PersonDto acceptRequest(String email, Long requestId) {
        User me = findUser(email);
        Friendship request = findPendingRequest(requestId);
        if (!request.getAddressee().getId().equals(me.getId())) {
            throw new ForbiddenException("Only the recipient can accept a friend request");
        }
        request.accept();
        syncBoth(me, request.getRequester());
        return people.toPerson(me, request.getRequester());
    }

    // odmítnutí (adresát) nebo zrušení (odesílatel) čekající žádosti
    @Transactional
    public void deleteRequest(String email, Long requestId) {
        User me = findUser(email);
        Friendship request = findPendingRequest(requestId);
        if (!request.involves(me)) {
            throw new ForbiddenException("This friend request does not belong to you");
        }
        friendshipRepository.delete(request);
    }

    // přestat sledovat: u přátel dál sleduje jen druhá strana, jednostranné sledování zmizí
    @Transactional
    public PersonDto removeFriend(String email, Long userId) {
        User me = findUser(email);
        Friendship relation = friendshipRepository.findBetween(me.getId(), userId)
                .filter(f -> f.getStatus() == FriendshipStatus.ACCEPTED || f.getRequester().getId().equals(me.getId()))
                .orElseThrow(() -> new NotFoundException("You do not follow this user"));
        User other = relation.otherThan(me);
        if (relation.getStatus() == FriendshipStatus.ACCEPTED) {
            relation.followedOnlyBy(other);
            syncBoth(me, other);
        } else {
            friendshipRepository.delete(relation);
        }
        friendshipRepository.flush();
        return people.toPerson(me, other);
    }

    // odebrat sledujícího: u přátel dál sleduji jen já, jednostranné sledování mě zmizí
    @Transactional
    public PersonDto removeFollower(String email, Long userId) {
        User me = findUser(email);
        Friendship relation = friendshipRepository.findBetween(me.getId(), userId)
                .filter(f -> f.getStatus() == FriendshipStatus.ACCEPTED || f.getAddressee().getId().equals(me.getId()))
                .orElseThrow(() -> new NotFoundException("This user does not follow you"));
        User other = relation.otherThan(me);
        if (relation.getStatus() == FriendshipStatus.ACCEPTED) {
            relation.followedOnlyBy(me);
            syncBoth(me, other);
        } else {
            friendshipRepository.delete(relation);
        }
        friendshipRepository.flush();
        return people.toPerson(me, other);
    }

    // sledující (včetně přátel), sledovaní (včetně přátel) a přátelé = vzájemné sledování
    public record FollowCounts(long followers, long following, long friends) {}

    @Transactional(readOnly = true)
    public FollowCounts counts(Long userId) {
        long friends = friendshipRepository.countOfUser(userId, FriendshipStatus.ACCEPTED);
        return new FollowCounts(friends + friendshipRepository.countByAddresseeIdAndStatus(userId, FriendshipStatus.PENDING),
                friends + friendshipRepository.countByRequesterIdAndStatus(userId, FriendshipStatus.PENDING), friends);
    }

    @Transactional(readOnly = true)
    public FollowCounts myCounts(String email) {
        return counts(findUser(email).getId());
    }

    // počet přátel ovlivňuje úspěchy obou stran
    private void syncBoth(User a, User b) {
        achievementService.syncAchievements(a);
        achievementService.syncAchievements(b);
    }

    @Transactional(readOnly = true)
    public List<PersonDto> getFriends(String email) {
        User me = findUser(email);
        List<User> friends = friendshipRepository.findAllOfUser(me.getId(), FriendshipStatus.ACCEPTED).stream()
                .map(f -> f.otherThan(me))
                .sorted(Comparator.comparing(User::getUsername, String.CASE_INSENSITIVE_ORDER))
                .toList();
        return people.toPeople(me, friends);
    }

    @Transactional(readOnly = true)
    public FriendRequestsDto getRequests(String email) {
        User me = findUser(email);
        List<Friendship> incoming = friendshipRepository.findByAddresseeIdAndStatusOrderByCreatedAtDesc(me.getId(), FriendshipStatus.PENDING);
        List<Friendship> outgoing = friendshipRepository.findByRequesterIdAndStatusOrderByCreatedAtDesc(me.getId(), FriendshipStatus.PENDING);
        return new FriendRequestsDto(
                toRequests(me, incoming, Friendship::getRequester),
                toRequests(me, outgoing, Friendship::getAddressee));
    }

    // počet žádostí čekajících na odpověď přihlášeného uživatele (odznak v menu)
    @Transactional(readOnly = true)
    public long countIncomingRequests(String email) {
        return friendshipRepository.countByAddresseeIdAndStatus(findUser(email).getId(), FriendshipStatus.PENDING);
    }

    private List<FriendRequestsDto.Request> toRequests(User me, List<Friendship> requests, Function<Friendship, User> otherSide) {
        List<PersonDto> persons = people.toPeople(me, requests.stream().map(otherSide).toList());
        return IntStream.range(0, requests.size())
                .mapToObj(i -> new FriendRequestsDto.Request(requests.get(i).getId(), persons.get(i), requests.get(i).getCreatedAt()))
                .toList();
    }

    private Friendship findPendingRequest(Long requestId) {
        return friendshipRepository.findById(requestId)
                .filter(f -> f.getStatus() == FriendshipStatus.PENDING)
                .orElseThrow(() -> new NotFoundException("Friend request not found"));
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException("User not found"));
    }

    // sociální funkce jsou dostupné všem cestovatelům včetně administrátorů, kromě zablokovaných účtů
    private User findTraveler(Long userId) {
        return userRepository.findById(userId)
                .filter(u -> !u.isBlocked())
                .orElseThrow(() -> new NotFoundException("User not found"));
    }
}
