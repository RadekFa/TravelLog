package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.GamificationDtos;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.FriendshipStatus;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.util.*;

/*
gamifikace: zkušenostní body (XP) a úrovně odvozené z dat uživatele, žebříček mezi přáteli
body se nikam neukládají, vždy se spočítají z aktuálních cest, úspěchů a fotek
(naplánované cesty s příjezdem v budoucnu se započítají, až začnou)
- 100 XP za každý navštívený stát, 250 XP za kontinent, 25 XP za cestu, 75 XP za úspěch,
  5 XP za fotku (započítá se nejvýše 100 fotek, aby body nešlo nafouknout nahráváním),
  10 XP za zápisek v deníku (nejvýše 200 zápisků), 20 XP za každé různé město z deníku
  a 50 XP za každý splněný sen ze seznamu přání a za každou splněnou týdenní či měsíční výzvu
- na úroveň L je potřeba celkem 50 * L * (L - 1) bodů, každá další úroveň je tedy o 100 XP dražší
*/
@Service
public class GamificationService {

    static final int XP_COUNTRY = 100;
    static final int XP_CONTINENT = 250;
    static final int XP_TRIP = 25;
    static final int XP_ACHIEVEMENT = 75;
    static final int XP_PHOTO = 5;
    static final int MAX_COUNTED_PHOTOS = 100;
    static final int XP_ENTRY = 10;
    static final int MAX_COUNTED_ENTRIES = 200;
    static final int XP_CITY = 20;
    static final int XP_DREAM = 50;
    public static final int XP_CHALLENGE = 50;

    // cestovatelské tituly podle úrovně (klíč = první úroveň, od které titul platí)
    private static final NavigableMap<Integer, String> RANKS = new TreeMap<>(Map.of(
            1, "newcomer", 3, "tourist", 6, "traveler", 10, "explorer", 15, "adventurer", 20, "globetrotter", 30, "legend"));

    private final UserRepository userRepository;
    private final UserVisitedCountryRepository visitRepository;
    private final UserAchievementRepository achievementRepository;
    private final TripPhotoRepository photoRepository;
    private final TripEntryRepository entryRepository;
    private final WishlistRepository wishlistRepository;
    private final UserChallengeRepository challengeRepository;
    private final FriendshipRepository friendshipRepository;
    private final PeopleMapper people;

    public GamificationService(UserRepository userRepository, UserVisitedCountryRepository visitRepository,
                               UserAchievementRepository achievementRepository, TripPhotoRepository photoRepository,
                               TripEntryRepository entryRepository, WishlistRepository wishlistRepository,
                               UserChallengeRepository challengeRepository,
                               FriendshipRepository friendshipRepository, PeopleMapper people) {
        this.userRepository = userRepository;
        this.visitRepository = visitRepository;
        this.achievementRepository = achievementRepository;
        this.photoRepository = photoRepository;
        this.entryRepository = entryRepository;
        this.wishlistRepository = wishlistRepository;
        this.challengeRepository = challengeRepository;
        this.friendshipRepository = friendshipRepository;
        this.people = people;
    }

    public static long xpFor(GamificationDtos.Breakdown b) {
        return b.countries() * XP_COUNTRY + b.continents() * XP_CONTINENT + b.trips() * XP_TRIP
                + b.achievements() * XP_ACHIEVEMENT + Math.min(b.photos(), MAX_COUNTED_PHOTOS) * XP_PHOTO
                + Math.min(b.entries(), MAX_COUNTED_ENTRIES) * XP_ENTRY + b.cities() * XP_CITY + b.dreams() * XP_DREAM
                + b.challenges() * XP_CHALLENGE;
    }

    // celkové body potřebné na danou úroveň
    public static long xpForLevel(int level) {
        return 50L * level * (level - 1);
    }

    public static int levelFor(long xp) {
        int level = (int) Math.floor((1 + Math.sqrt(1 + 4.0 * xp / 50)) / 2);
        // ochrana proti chybě zaokrouhlení přesně na hranici úrovně
        while (xpForLevel(level + 1) <= xp) level++;
        while (level > 1 && xpForLevel(level) > xp) level--;
        return Math.max(level, 1);
    }

    public static String rankFor(int level) {
        return RANKS.floorEntry(Math.max(level, 1)).getValue();
    }

    public static GamificationDtos.Level levelOf(GamificationDtos.Breakdown breakdown) {
        long xp = xpFor(breakdown);
        int level = levelFor(xp);
        return new GamificationDtos.Level(xp, level, xpForLevel(level), xpForLevel(level + 1), rankFor(level), breakdown);
    }

    @Transactional(readOnly = true)
    public GamificationDtos.Level getLevel(String email) {
        User me = findUser(email);
        return levelOf(breakdowns(List.of(me.getId())).get(me.getId()));
    }

    // přihlášený uživatel a jeho přátelé seřazení podle bodů
    @Transactional(readOnly = true)
    public List<GamificationDtos.LeaderboardEntry> getLeaderboard(String email) {
        User me = findUser(email);
        List<User> members = new ArrayList<>();
        members.add(me);
        friendshipRepository.findAllOfUser(me.getId(), FriendshipStatus.ACCEPTED).stream()
                .map(f -> f.otherThan(me))
                .filter(friend -> !friend.isBlocked() && people.canView(me, friend))
                .forEach(members::add);

        Map<Long, GamificationDtos.Breakdown> stats = breakdowns(members.stream().map(User::getId).toList());
        List<PersonDto> persons = people.toPeople(me, members);

        List<GamificationDtos.LeaderboardEntry> entries = new ArrayList<>();
        for (int i = 0; i < members.size(); i++) {
            User member = members.get(i);
            GamificationDtos.Breakdown b = stats.get(member.getId());
            GamificationDtos.Level level = levelOf(b);
            entries.add(new GamificationDtos.LeaderboardEntry(persons.get(i), member.getId().equals(me.getId()),
                    level.xp(), level.level(), level.rank(), b.countries(), b.continents()));
        }
        entries.sort(Comparator.comparingLong(GamificationDtos.LeaderboardEntry::xp).reversed()
                .thenComparing(e -> e.person().username(), String.CASE_INSENSITIVE_ORDER));
        return entries;
    }

    // souhrny všech vybraných uživatelů několika agregačními dotazy (bez dotazu na každého zvlášť)
    private Map<Long, GamificationDtos.Breakdown> breakdowns(List<Long> userIds) {
        Map<Long, long[]> trips = new HashMap<>();
        LocalDate today = LocalDate.now();
        for (Object[] row : visitRepository.summarizeStartedByUserIds(userIds, today)) {
            trips.put((Long) row[0], new long[]{(Long) row[1], (Long) row[2], (Long) row[3]});
        }
        Map<Long, Long> achievements = toCounts(achievementRepository.countByUserIds(userIds));
        Map<Long, Long> photos = toCounts(photoRepository.countByUserIds(userIds));
        Map<Long, Long> entries = toCounts(entryRepository.countByUserIds(userIds));
        Map<Long, Long> cities = toCounts(entryRepository.countCitiesByUserIds(userIds));
        Map<Long, Long> dreams = toCounts(wishlistRepository.countFulfilledByUserIds(userIds, today));
        Map<Long, Long> challenges = toCounts(challengeRepository.countByUserIds(userIds));

        Map<Long, GamificationDtos.Breakdown> result = new HashMap<>();
        for (Long id : userIds) {
            long[] t = trips.getOrDefault(id, new long[3]);
            result.put(id, new GamificationDtos.Breakdown(t[0], t[1], t[2],
                    achievements.getOrDefault(id, 0L), photos.getOrDefault(id, 0L),
                    entries.getOrDefault(id, 0L), cities.getOrDefault(id, 0L), dreams.getOrDefault(id, 0L),
                    challenges.getOrDefault(id, 0L)));
        }
        return result;
    }

    private static Map<Long, Long> toCounts(List<Object[]> rows) {
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] row : rows) counts.put((Long) row[0], (Long) row[1]);
        return counts;
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
