package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.FeedItemDto;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.dto.ProfileDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.Friendship;
import cz.upa.travellogbackend.model.FriendshipStatus;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserSetting;
import cz.upa.travellogbackend.repository.FriendshipRepository;
import cz.upa.travellogbackend.repository.UserAchievementRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/*
servisní vrstva pro profily ostatních cestovatelů, jejich vyhledávání a přehled aktivity přátel
obsah profilu (cesty s poznámkami a fotkami, úspěchy) se vydá jen tomu, komu to dovoluje nastavení soukromí
*/
@Service
public class ProfileService {

    private static final int SEARCH_LIMIT = 20;
    private static final int FEED_LIMIT = 30;

    private final UserRepository userRepository;
    private final FriendshipRepository friendshipRepository;
    private final UserVisitedCountryRepository visitRepository;
    private final UserAchievementRepository userAchievementRepository;
    private final PeopleMapper people;
    private final VisitMapper visitMapper;

    public ProfileService(UserRepository userRepository, FriendshipRepository friendshipRepository,
                          UserVisitedCountryRepository visitRepository, UserAchievementRepository userAchievementRepository,
                          PeopleMapper people, VisitMapper visitMapper) {
        this.userRepository = userRepository;
        this.friendshipRepository = friendshipRepository;
        this.visitRepository = visitRepository;
        this.userAchievementRepository = userAchievementRepository;
        this.people = people;
        this.visitMapper = visitMapper;
    }

    // hledání podle uživatelského nebo celého jména (alespoň 2 znaky)
    @Transactional(readOnly = true)
    public List<PersonDto> search(String email, String query) {
        String trimmed = query == null ? "" : query.strip();
        if (trimmed.length() < 2) {
            return List.of();
        }
        User me = findUser(email);
        List<User> found = userRepository.searchTravelers(trimmed, me.getId(), PageRequest.of(0, SEARCH_LIMIT));
        return people.toPeople(me, found);
    }

    @Transactional(readOnly = true)
    public ProfileDto getProfile(String email, Long userId) {
        User me = findUser(email);
        User owner = userRepository.findById(userId)
                .filter(u -> !u.isBlocked()) // zablokovaný účet se ostatním nezobrazuje
                .orElseThrow(() -> new NotFoundException("User not found"));

        PersonDto person = people.toPerson(me, owner);
        if (!people.canView(me, owner)) {
            return new ProfileDto(person, false, null, null, null);
        }

        var trips = visitRepository.findByUserId(owner.getId()).stream()
                .sorted(Comparator.comparing(v -> v.getArrivalDate(), Comparator.reverseOrder()))
                .map(visitMapper::toPublicDto)
                .toList();
        var achievements = userAchievementRepository.findByUserId(owner.getId()).stream()
                .sorted(Comparator.comparing(ua -> ua.getEarnedAt(), Comparator.reverseOrder()))
                .map(ua -> new ProfileDto.EarnedAchievement(ua.getAchievement().getCode(), ua.getEarnedAt()))
                .toList();
        return new ProfileDto(person, true, owner.getRegistrationYear(), trips, achievements);
    }

    // nové cesty a úspěchy přátel, jejichž soukromí to dovoluje, od nejnovějších
    @Transactional(readOnly = true)
    public List<FeedItemDto> getFeed(String email) {
        User me = findUser(email);
        List<Friendship> friendships = friendshipRepository.findAllOfUser(me.getId(), FriendshipStatus.ACCEPTED);
        List<User> friends = friendships.stream().map(f -> f.otherThan(me)).toList();
        Map<Long, UserSetting> settings = people.settingsOf(friends);
        Map<Long, Friendship> relations = friendships.stream()
                .collect(Collectors.toMap(f -> f.otherThan(me).getId(), Function.identity()));

        List<User> visibleFriends = friends.stream()
                .filter(friend -> people.canView(me, friend, relations.get(friend.getId()), settings.get(friend.getId())))
                .toList();
        if (visibleFriends.isEmpty()) {
            return List.of();
        }

        Map<Long, PersonDto> persons = people.toPeople(me, visibleFriends).stream()
                .collect(Collectors.toMap(PersonDto::id, Function.identity()));
        List<Long> ids = new ArrayList<>(persons.keySet());
        PageRequest page = PageRequest.of(0, FEED_LIMIT);

        Stream<FeedItemDto> trips = visitRepository.findRecentByUserIds(ids, page).stream()
                .map(v -> new FeedItemDto(FeedItemDto.Type.TRIP, persons.get(v.getUser().getId()), v.getCreatedAt(),
                        v.getId(), v.getCountry().getIsoCode(), null));
        Stream<FeedItemDto> achievements = userAchievementRepository.findRecentByUserIds(ids, page).stream()
                .map(ua -> new FeedItemDto(FeedItemDto.Type.ACHIEVEMENT, persons.get(ua.getUser().getId()), ua.getEarnedAt(),
                        null, null, ua.getAchievement().getCode()));

        return Stream.concat(trips, achievements)
                .sorted(Comparator.comparing(FeedItemDto::date).reversed())
                .limit(FEED_LIMIT)
                .toList();
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException("User not found"));
    }
}
