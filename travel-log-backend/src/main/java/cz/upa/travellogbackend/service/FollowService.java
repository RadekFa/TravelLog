package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.Follow;
import cz.upa.travellogbackend.model.FollowStatus;
import cz.upa.travellogbackend.model.ProfileVisibility;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserSetting;
import cz.upa.travellogbackend.repository.FollowRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserSettingRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.Comparator;
import java.util.List;
import java.util.function.Function;

/*
sledování jako na Instagramu: veřejný účet jde sledovat hned, u soukromého (a „jen já“) vznikne žádost ke schválení
přátelé = vzájemné schválené sledování (počet přátel se promítá do úspěchů obou stran)
*/
@Service
public class FollowService {

    private static final Logger logger = LoggerFactory.getLogger(FollowService.class);

    // počty sledujících, sledovaných a přátel (jsou vidět i u profilu, který jinak vidět není)
    public record FollowCounts(long followers, long following, long friends) {}

    // čekající žádost o sledování
    public record Request(PersonDto user, LocalDateTime createdAt) {}

    public record Requests(List<Request> incoming, List<Request> outgoing) {}

    private final FollowRepository followRepository;
    private final UserRepository userRepository;
    private final UserSettingRepository settingRepository;
    private final PeopleMapper people;
    private final AchievementService achievementService;

    public FollowService(FollowRepository followRepository, UserRepository userRepository, UserSettingRepository settingRepository,
                         PeopleMapper people, AchievementService achievementService) {
        this.followRepository = followRepository;
        this.userRepository = userRepository;
        this.settingRepository = settingRepository;
        this.people = people;
        this.achievementService = achievementService;
    }

    // sledovat: veřejný účet hned, jinak žádost; opakované sledování nic nezmění
    @Transactional
    public PersonDto follow(String email, Long targetId) {
        User me = findUser(email);
        if (me.getId().equals(targetId)) throw new IllegalArgumentException("You cannot follow yourself");
        User target = findTraveler(targetId);
        // mezi zablokovanými sledování nejde (důvod se druhé straně neprozrazuje)
        if (people.isBlockedBetween(me, target)) throw new IllegalArgumentException("Following is not possible");
        if (followRepository.findByFollowerIdAndFollowedId(me.getId(), target.getId()).isEmpty()) {
            boolean publicAccount = settingRepository.findByUserId(target.getId())
                    .map(UserSetting::getProfileVisibility).orElse(ProfileVisibility.FOLLOWERS) == ProfileVisibility.PUBLIC;
            followRepository.save(new Follow(me, target, publicAccount));
            followRepository.flush();
            if (publicAccount) syncBoth(me, target);
            logger.info("User {} {} user {}", me.getId(), publicAccount ? "follows" : "requested to follow", target.getId());
        }
        return people.toPerson(me, target);
    }

    // přestat sledovat nebo zrušit žádost
    @Transactional
    public PersonDto unfollow(String email, Long targetId) {
        User me = findUser(email);
        Follow follow = followRepository.findByFollowerIdAndFollowedId(me.getId(), targetId)
                .orElseThrow(() -> new NotFoundException("You do not follow this user"));
        User target = follow.getFollowed();
        followRepository.delete(follow);
        followRepository.flush();
        if (follow.isApproved()) syncBoth(me, target);
        return people.toPerson(me, target);
    }

    // schválit žádost o sledování mého soukromého účtu
    @Transactional
    public PersonDto approve(String email, Long followerId) {
        User me = findUser(email);
        Follow request = followRepository.findByFollowerIdAndFollowedId(followerId, me.getId())
                .filter(f -> f.getStatus() == FollowStatus.REQUESTED)
                .orElseThrow(() -> new NotFoundException("Follow request not found"));
        request.approve();
        followRepository.flush();
        syncBoth(me, request.getFollower());
        return people.toPerson(me, request.getFollower());
    }

    // odebrat sledujícího nebo odmítnout jeho žádost
    @Transactional
    public PersonDto removeFollower(String email, Long followerId) {
        User me = findUser(email);
        Follow follow = followRepository.findByFollowerIdAndFollowedId(followerId, me.getId())
                .orElseThrow(() -> new NotFoundException("This user does not follow you"));
        User follower = follow.getFollower();
        followRepository.delete(follow);
        followRepository.flush();
        if (follow.isApproved()) syncBoth(me, follower);
        return people.toPerson(me, follower);
    }

    // po přepnutí na veřejný účet se čekající žádosti schválí (jako na Instagramu)
    @Transactional
    public void approveAllRequests(User user) {
        List<Follow> pending = followRepository.findFollowersOf(user.getId(), FollowStatus.REQUESTED);
        pending.forEach(Follow::approve);
        followRepository.flush();
        pending.forEach(f -> syncBoth(user, f.getFollower()));
    }

    // přátelé = vzájemné schválené sledování
    @Transactional(readOnly = true)
    public List<PersonDto> getFriends(String email) {
        User me = findUser(email);
        return people.toPeople(me, sorted(followRepository.findFriendsOf(me.getId())));
    }

    @Transactional(readOnly = true)
    public List<PersonDto> getFollowers(String email) {
        User me = findUser(email);
        return people.toPeople(me, sorted(followRepository.findFollowersOf(me.getId(), FollowStatus.APPROVED).stream()
                .map(Follow::getFollower).toList()));
    }

    @Transactional(readOnly = true)
    public List<PersonDto> getFollowing(String email) {
        User me = findUser(email);
        return people.toPeople(me, sorted(followRepository.findFollowingOf(me.getId(), FollowStatus.APPROVED).stream()
                .map(Follow::getFollowed).toList()));
    }

    // žádosti: kdo žádá o sledování mě (ke schválení) a o čí sledování žádám já
    @Transactional(readOnly = true)
    public Requests getRequests(String email) {
        User me = findUser(email);
        return new Requests(
                toRequests(me, followRepository.findFollowersOf(me.getId(), FollowStatus.REQUESTED), Follow::getFollower),
                toRequests(me, followRepository.findFollowingOf(me.getId(), FollowStatus.REQUESTED), Follow::getFollowed));
    }

    // počet žádostí čekajících na mé schválení (odznak v menu)
    @Transactional(readOnly = true)
    public long countIncomingRequests(String email) {
        return followRepository.countByFollowedIdAndStatus(findUser(email).getId(), FollowStatus.REQUESTED);
    }

    @Transactional(readOnly = true)
    public FollowCounts counts(Long userId) {
        return new FollowCounts(followRepository.countByFollowedIdAndStatus(userId, FollowStatus.APPROVED),
                followRepository.countByFollowerIdAndStatus(userId, FollowStatus.APPROVED),
                followRepository.countFriendsOf(userId));
    }

    @Transactional(readOnly = true)
    public FollowCounts myCounts(String email) {
        return counts(findUser(email).getId());
    }

    private List<Request> toRequests(User me, List<Follow> follows, Function<Follow, User> otherSide) {
        List<User> users = follows.stream().map(otherSide).filter(u -> !u.isBlocked()).toList();
        List<PersonDto> persons = users.isEmpty() ? List.of() : people.toPeople(me, users);
        return java.util.stream.IntStream.range(0, users.size())
                .mapToObj(i -> new Request(persons.get(i), follows.stream().filter(f -> otherSide.apply(f) == users.get(i))
                        .findFirst().map(Follow::getCreatedAt).orElse(null)))
                .toList();
    }

    private static List<User> sorted(List<User> users) {
        return users.stream().filter(u -> !u.isBlocked())
                .sorted(Comparator.comparing(User::getUsername, String.CASE_INSENSITIVE_ORDER)).toList();
    }

    // počet přátel ovlivňuje úspěchy obou stran
    private void syncBoth(User a, User b) {
        achievementService.syncAchievements(a);
        achievementService.syncAchievements(b);
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }

    // zablokovaný účet se ostatním chová, jako by neexistoval
    private User findTraveler(Long userId) {
        return userRepository.findById(userId).filter(u -> !u.isBlocked())
                .orElseThrow(() -> new NotFoundException("User not found"));
    }
}
