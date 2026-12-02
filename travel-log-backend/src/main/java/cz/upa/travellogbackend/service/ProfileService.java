package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.FeedItemDto;
import cz.upa.travellogbackend.dto.MyActivityDto;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.dto.ProfileDto;
import cz.upa.travellogbackend.exception.ForbiddenException;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.RecapShare;
import cz.upa.travellogbackend.repository.RecapShareRepository;
import cz.upa.travellogbackend.model.ActivityAudience;
import cz.upa.travellogbackend.model.FeedScope;
import cz.upa.travellogbackend.model.Friendship;
import cz.upa.travellogbackend.model.TripComment;
import cz.upa.travellogbackend.model.TripLike;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.model.FriendshipStatus;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserSetting;
import cz.upa.travellogbackend.repository.FriendshipRepository;
import cz.upa.travellogbackend.repository.TripCommentRepository;
import cz.upa.travellogbackend.repository.TripLikeRepository;
import cz.upa.travellogbackend.repository.UserAchievementRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserSettingRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.LinkedHashSet;
import java.util.Set;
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
    // příspěvků na jednu stránku přehledu; další stránka se načte kurzorem before (datum posledního příspěvku)
    static final int FEED_PAGE = 20;
    private static final int PREVIEW_LIKERS = 3;
    private static final int PREVIEW_COMMENTS = 2;

    private final UserRepository userRepository;
    private final FriendshipRepository friendshipRepository;
    private final UserVisitedCountryRepository visitRepository;
    private final UserAchievementRepository userAchievementRepository;
    private final PeopleMapper people;
    private final VisitMapper visitMapper;
    private final TripLikeRepository likeRepository;
    private final TripCommentRepository commentRepository;
    private final UserSettingRepository settingRepository;
    private final cz.upa.travellogbackend.repository.CommentLikeRepository commentLikeRepository;
    private final RecapShareRepository recapShareRepository;
    private final RecapService recapService;
    private final MentionService mentionService;
    private final FriendshipService friendshipService;

    public ProfileService(UserRepository userRepository, FriendshipRepository friendshipRepository,
                          UserVisitedCountryRepository visitRepository, UserAchievementRepository userAchievementRepository,
                          PeopleMapper people, VisitMapper visitMapper,
                          TripLikeRepository likeRepository, TripCommentRepository commentRepository,
                          UserSettingRepository settingRepository,
                          cz.upa.travellogbackend.repository.CommentLikeRepository commentLikeRepository,
                          RecapShareRepository recapShareRepository, RecapService recapService, MentionService mentionService,
                          FriendshipService friendshipService) {
        this.userRepository = userRepository;
        this.friendshipRepository = friendshipRepository;
        this.visitRepository = visitRepository;
        this.userAchievementRepository = userAchievementRepository;
        this.people = people;
        this.visitMapper = visitMapper;
        this.likeRepository = likeRepository;
        this.commentRepository = commentRepository;
        this.settingRepository = settingRepository;
        this.commentLikeRepository = commentLikeRepository;
        this.recapShareRepository = recapShareRepository;
        this.recapService = recapService;
        this.mentionService = mentionService;
        this.friendshipService = friendshipService;
    }

    // hledání podle uživatelského nebo celého jména (alespoň 2 znaky)
    @Transactional(readOnly = true)
    public List<PersonDto> search(String email, String query) {
        String trimmed = query == null ? "" : query.strip();
        if (trimmed.length() < 2) {
            return List.of();
        }
        User me = findUser(email);
        // kdo přihlášeného zablokoval, se mu ve hledání neukáže
        Set<Long> blockingMe = new HashSet<>(people.hiddenFrom(me));
        blockingMe.removeAll(people.blockedBy(me));
        List<User> found = userRepository.searchTravelers(trimmed, me.getId(), PageRequest.of(0, SEARCH_LIMIT)).stream()
                .filter(u -> !blockingMe.contains(u.getId()))
                .toList();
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
            FriendshipService.FollowCounts counts = friendshipService.counts(owner.getId());
            return new ProfileDto(person, false, null, null, null, counts.followers(), counts.following());
        }

        var trips = visitRepository.findByUserId(owner.getId()).stream()
                .sorted(Comparator.comparing(v -> v.getArrivalDate(), Comparator.reverseOrder()))
                .map(visitMapper::toPublicDto)
                .toList();
        var achievements = userAchievementRepository.findByUserId(owner.getId()).stream()
                .sorted(Comparator.comparing(ua -> ua.getEarnedAt(), Comparator.reverseOrder()))
                .map(ua -> new ProfileDto.EarnedAchievement(ua.getAchievement().getCode(), ua.getEarnedAt()))
                .toList();
        FriendshipService.FollowCounts counts = friendshipService.counts(owner.getId());
        return new ProfileDto(person, true, owner.getRegistrationYear(), trips, achievements, counts.followers(), counts.following());
    }

    // autor cesty bez jejího obsahu (zamčená cesta: „profil nesleduješ“ s tlačítkem Sledovat)
    @Transactional(readOnly = true)
    public PersonDto getTripOwner(String email, Long tripId) {
        User me = findUser(email);
        User owner = visitRepository.findById(tripId).map(UserVisitedCountry::getUser)
                .filter(u -> !u.isBlocked() && !people.isBlockedBetween(me, u))
                .orElseThrow(() -> new NotFoundException("Trip not found"));
        return people.toPerson(me, owner);
    }

    // jedna cesta pro detail cesty; vlastní, nebo cizí, pokud to dovoluje soukromí autora
    @Transactional(readOnly = true)
    public ProfileDto.TripView getTrip(String email, Long tripId) {
        User me = findUser(email);
        UserVisitedCountry trip = visitRepository.findById(tripId)
                .orElseThrow(() -> new NotFoundException("Trip not found"));
        User owner = trip.getUser();
        boolean mine = owner.getId().equals(me.getId());
        if (!mine && (owner.isBlocked() || !people.canView(me, owner))) {
            throw new ForbiddenException("You cannot see this trip");
        }
        return new ProfileDto.TripView(people.toPerson(me, owner), visitMapper.toPublicDto(trip));
    }

    // nové cesty a úspěchy přátel, jejichž soukromí to dovoluje, od nejnovějších;
    // v rozsahu ALL navíc aktivita cestovatelů, kteří ji sdílí se všemi (veřejný profil + sdílení se všemi)
    @Transactional(readOnly = true)
    public List<FeedItemDto> getFeed(String email, FeedScope scope, LocalDateTime before) {
        User me = findUser(email);
        List<Friendship> friendships = friendshipRepository.findAllOfUser(me.getId(), FriendshipStatus.ACCEPTED);
        List<User> friends = friendships.stream().map(f -> f.otherThan(me)).toList();
        Map<Long, UserSetting> settings = people.settingsOf(friends);
        Map<Long, Friendship> relations = friendships.stream()
                .collect(Collectors.toMap(f -> f.otherThan(me).getId(), Function.identity()));

        // přátelé, jejichž soukromí dovoluje profil vidět a kteří aktivitu nesdílí „jen sobě“
        // zablokovaní uživatelé (v obou směrech) se v přehledu neukazují vůbec
        Set<Long> hidden = people.hiddenFrom(me);
        List<User> visibleFriends = friends.stream()
                .filter(friend -> !hidden.contains(friend.getId()))
                .filter(friend -> people.canView(me, friend, relations.get(friend.getId()), settings.get(friend.getId())))
                .filter(friend -> settings.get(friend.getId()) == null
                        || settings.get(friend.getId()).getActivityAudience() != ActivityAudience.ONLY_ME)
                .toList();
        // autoři cest a úspěchů v přehledu: viditelní přátelé, v rozsahu ALL i ti, kdo sdílí se všemi
        Map<Long, User> authors = new java.util.LinkedHashMap<>();
        visibleFriends.forEach(friend -> authors.put(friend.getId(), friend));
        if (scope == FeedScope.ALL) {
            settingRepository.findSharingWithEveryone(me.getId()).stream()
                    .filter(s -> !hidden.contains(s.getUser().getId()))
                    .forEach(s -> authors.putIfAbsent(s.getUser().getId(), s.getUser()));
        }
        PageRequest page = PageRequest.of(0, FEED_PAGE);

        // reakce ostatních na moje cesty nejsou v přehledu, ale v upozorněních (NotificationService)
        Set<User> involved = new LinkedHashSet<>(authors.values());
        if (involved.isEmpty()) {
            return List.of();
        }
        Map<Long, PersonDto> persons = people.toPeople(me, new ArrayList<>(involved)).stream()
                .collect(Collectors.toMap(PersonDto::id, Function.identity()));
        List<Long> friendIds = List.copyOf(authors.keySet());

        List<UserVisitedCountry> friendTrips = friendIds.isEmpty() ? List.of() : visitRepository.findRecentByUserIds(friendIds, before, page);
        List<cz.upa.travellogbackend.model.UserAchievement> shared = friendIds.isEmpty() ? List.of()
                : userAchievementRepository.findRecentSharedByUserIds(friendIds, before, page);
        List<RecapShare> recaps = friendIds.isEmpty() ? List.of() : recapShareRepository.findRecentByUserIds(friendIds, before, page);
        return buildItems(me, hidden, friendTrips, shared, recaps, persons);
    }

    // moje aktivita: vlastní cesty a sdílené úspěchy, jak je vidí ostatní, a komu se skutečně zobrazují
    @Transactional(readOnly = true)
    public MyActivityDto getMyActivity(String email, LocalDateTime before) {
        User me = findUser(email);
        Set<Long> hidden = people.hiddenFrom(me);
        PageRequest page = PageRequest.of(0, FEED_PAGE);
        Map<Long, PersonDto> persons = Map.of(me.getId(), people.toPerson(me, me));
        List<FeedItemDto> items = buildItems(me, hidden, visitRepository.findRecentByUserIds(List.of(me.getId()), before, page),
                userAchievementRepository.findRecentSharedByUserIds(List.of(me.getId()), before, page),
                recapShareRepository.findRecentByUserIds(List.of(me.getId()), before, page), persons);
        UserSetting setting = settingRepository.findByUserId(me.getId()).orElse(null);
        long friends = friendshipRepository.countOfUser(me.getId(), FriendshipStatus.ACCEPTED);
        return new MyActivityDto(effectiveAudience(setting), friends, items);
    }

    // komu se aktivita skutečně zobrazí (stejně jako v přehledu ostatních):
    // se soukromým profilem nikomu, se všemi jen s veřejným profilem
    static ActivityAudience effectiveAudience(UserSetting setting) {
        if (setting == null) return ActivityAudience.FRIENDS;
        if (setting.getProfileVisibility() == cz.upa.travellogbackend.model.ProfileVisibility.PRIVATE
                || setting.getActivityAudience() == ActivityAudience.ONLY_ME) {
            return ActivityAudience.ONLY_ME;
        }
        if (setting.getActivityAudience() == ActivityAudience.EVERYONE
                && setting.getProfileVisibility() == cz.upa.travellogbackend.model.ProfileVisibility.PUBLIC) {
            return ActivityAudience.EVERYONE;
        }
        return ActivityAudience.FRIENDS;
    }

    // příspěvky z cest a sdílených úspěchů s počty reakcí, lajkujícími a náhledem komentářů, od nejnovějších
    // oba zdroje vrací nejvýš stránku záznamů starších než kurzor; po sloučení se vezme nejnovějších FEED_PAGE,
    // takže nic novějšího než poslední vrácený příspěvek nechybí a další stránka naváže přes before
    private List<FeedItemDto> buildItems(User me, Set<Long> hidden, List<UserVisitedCountry> tripList,
                                         List<cz.upa.travellogbackend.model.UserAchievement> shared, List<RecapShare> recaps,
                                         Map<Long, PersonDto> persons) {
        List<UserVisitedCountry> friendTrips = tripList;
        List<Long> tripIds = friendTrips.stream().map(UserVisitedCountry::getId).toList();
        Map<Long, Long> likeCounts = tripIds.isEmpty() ? Map.of() : toCounts(likeRepository.countByVisitIds(tripIds));
        Map<Long, Long> commentCounts = tripIds.isEmpty() ? Map.of() : toCounts(commentRepository.countByVisitIds(tripIds));
        Set<Long> likedByMe = tripIds.isEmpty() ? Set.of() : new HashSet<>(likeRepository.findLikedVisitIds(tripIds, me.getId()));

        // náhled příspěvku: první tři lajkující a dva nejnovější komentáře (bez zablokovaných účtů)
        Map<Long, List<User>> likersByTrip = new HashMap<>();
        if (!tripIds.isEmpty()) {
            likeRepository.findByVisitIdsNewestFirst(tripIds).stream()
                    .filter(l -> !l.getUser().isBlocked() && !hidden.contains(l.getUser().getId()))
                    .forEach(l -> {
                        List<User> list = likersByTrip.computeIfAbsent(l.getVisit().getId(), id -> new ArrayList<>());
                        if (list.size() < PREVIEW_LIKERS) list.add(l.getUser());
                    });
        }
        Map<Long, List<TripComment>> commentsByTrip = new HashMap<>();
        Map<Long, Long> replyCounts = new HashMap<>();
        if (!tripIds.isEmpty()) {
            commentRepository.findByVisitIdsNewestFirst(tripIds).stream()
                    .filter(c -> !c.getUser().isBlocked() && !hidden.contains(c.getUser().getId()))
                    .forEach(c -> {
                        if (c.getParent() != null) {
                            replyCounts.merge(c.getParent().getId(), 1L, Long::sum);
                            return;
                        }
                        List<TripComment> list = commentsByTrip.computeIfAbsent(c.getVisit().getId(), id -> new ArrayList<>());
                        if (list.size() < PREVIEW_COMMENTS) list.add(0, c);
                    });
        }
        List<Long> previewIds = commentsByTrip.values().stream().flatMap(List::stream).map(TripComment::getId).toList();
        Map<Long, List<cz.upa.travellogbackend.model.CommentLike>> previewLikes = previewIds.isEmpty() ? Map.of()
                : commentLikeRepository.findByCommentIds(previewIds).stream()
                        .filter(l -> !l.getUser().isBlocked() && !hidden.contains(l.getUser().getId()))
                        .collect(Collectors.groupingBy(l -> l.getComment().getId()));
        Map<Long, List<cz.upa.travellogbackend.dto.MentionDto>> previewMentions = mentionService.of(previewIds, hidden);
        // lajkující a autoři komentářů v náhledu (avatar podle jejich soukromí)
        Set<User> previewUsers = new LinkedHashSet<>();
        likersByTrip.values().forEach(previewUsers::addAll);
        commentsByTrip.values().forEach(list -> list.forEach(c -> previewUsers.add(c.getUser())));
        Map<Long, PersonDto> likerPersons = previewUsers.isEmpty() ? Map.of() : people.toPeople(me, new ArrayList<>(previewUsers)).stream()
                .collect(Collectors.toMap(PersonDto::id, Function.identity()));

        Stream<FeedItemDto> trips = friendTrips.stream()
                .map(v -> FeedItemDto.trip(persons.get(v.getUser().getId()), v.getCreatedAt(), visitMapper.toPublicDto(v),
                        likeCounts.getOrDefault(v.getId(), 0L), commentCounts.getOrDefault(v.getId(), 0L), likedByMe.contains(v.getId()),
                        likersByTrip.getOrDefault(v.getId(), List.of()).stream().map(u -> likerPersons.get(u.getId())).toList(),
                        commentsByTrip.getOrDefault(v.getId(), List.of()).stream()
                                .map(c -> new FeedItemDto.CommentPreview(c.getId(), likerPersons.get(c.getUser().getId()), c.getText(),
                                        c.getCreatedAt(), c.getEditedAt() != null, c.getUser().getId().equals(me.getId()),
                                        c.getUser().getId().equals(me.getId()) || "ROLE_ADMIN".equals(me.getRole()),
                                        previewLikes.getOrDefault(c.getId(), List.of()).size(),
                                        previewLikes.getOrDefault(c.getId(), List.of()).stream().anyMatch(l -> l.getUser().getId().equals(me.getId())),
                                        replyCounts.getOrDefault(c.getId(), 0L),
                                        previewMentions.getOrDefault(c.getId(), List.of())))
                                .toList()));
        Stream<FeedItemDto> achievements = shared.stream()
                .map(ua -> FeedItemDto.achievement(persons.get(ua.getUser().getId()), ua.getSharedAt(), ua.getAchievement().getCode(),
                        ua.getShareNote()));
        Stream<FeedItemDto> recapItems = recaps.stream()
                .map(r -> FeedItemDto.recap(persons.get(r.getUser().getId()), r.getSharedAt(),
                        recapService.summaryOf(r.getUser(), r.getYear()), r.getNote()));
        return Stream.of(trips, achievements, recapItems).flatMap(Function.identity())
                .sorted(Comparator.comparing(FeedItemDto::date).reversed())
                .limit(FEED_PAGE)
                .toList();
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException("User not found"));
    }

    private static Map<Long, Long> toCounts(List<Object[]> rows) {
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] row : rows) counts.put((Long) row[0], (Long) row[1]);
        return counts;
    }
}
