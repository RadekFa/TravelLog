package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AchievementDto;
import cz.upa.travellogbackend.model.*;
import cz.upa.travellogbackend.repository.FollowRepository;
import cz.upa.travellogbackend.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/*
servisní vrstva pro výpočet a správu cestovatelských úspěchů
pokrok k jednotlivým úspěchům se počítá z aktuálních dat uživatele (cesty, deník, fotky, trasy, přátelé, seznam přání)
tabulka user_achievements uchovává okamžik získání a synchronizuje se po každé změně těchto dat
vzácnost úspěchu je podíl uživatelů, kteří ho získali
*/
@Service
public class AchievementService {

    private final AchievementRepository achievementRepository;
    private final UserVisitedCountryRepository visitedCountryRepository;
    private final UserAchievementRepository userAchievementRepository;
    private final TripPhotoRepository photoRepository;
    private final PlannedRouteRepository routeRepository;
    private final FollowRepository followRepository;
    private final WishlistRepository wishlistRepository;
    private final TripLikeRepository likeRepository;
    private final TripCommentRepository commentRepository;
    private final QuizResultRepository quizRepository;
    private final UserChallengeRepository challengeRepository;
    private final UserRepository userRepository;

    public AchievementService(AchievementRepository achievementRepository,
                              UserVisitedCountryRepository visitedCountryRepository,
                              UserAchievementRepository userAchievementRepository,
                              TripPhotoRepository photoRepository,
                              PlannedRouteRepository routeRepository,
                              FollowRepository followRepository,
                              WishlistRepository wishlistRepository,
                              TripLikeRepository likeRepository,
                              TripCommentRepository commentRepository,
                              QuizResultRepository quizRepository,
                              UserChallengeRepository challengeRepository,
                              UserRepository userRepository) {
        this.achievementRepository = achievementRepository;
        this.visitedCountryRepository = visitedCountryRepository;
        this.userAchievementRepository = userAchievementRepository;
        this.photoRepository = photoRepository;
        this.routeRepository = routeRepository;
        this.followRepository = followRepository;
        this.wishlistRepository = wishlistRepository;
        this.likeRepository = likeRepository;
        this.commentRepository = commentRepository;
        this.quizRepository = quizRepository;
        this.challengeRepository = challengeRepository;
        this.userRepository = userRepository;
    }

    // cesta se počítá jako popsaná den po dni, jen pokud trvala alespoň tolik dní
    static final int MIN_DIARY_TRIP_DAYS = 3;
    // balicí seznam se počítá do úspěchu, jen pokud má alespoň tolik položek
    static final int MIN_PACKING_ITEMS = 5;

    // počty z kvízu a výzev (samostatně, aby se souhrn nerozrůstal o další parametry)
    static final int SHARE_NOTE_MAX = 280;

    record Extras(long quizRounds, long quizPerfect, long quizCorrect, long challenges, long videos) {
        static final Extras NONE = new Extras(0, 0, 0, 0, 0);
    }

    // souhrn dat uživatele, ze kterého se počítá pokrok ke všem úspěchům
    record Progress(List<UserVisitedCountry> trips, long photos, long completedRoutes, long friends, List<WishlistItem> wishlist,
                    long likesReceived, long commentsWritten, long packedTrips, Extras extras) {

        Set<Country> countries() {
            return trips.stream().map(UserVisitedCountry::getCountry).collect(Collectors.toSet());
        }

        // nejdelší cesta ve dnech včetně dne příjezdu i odjezdu
        int longestTripDays() {
            return trips.stream()
                    .filter(t -> t.getArrivalDate() != null && t.getDepartureDate() != null)
                    .mapToInt(t -> (int) ChronoUnit.DAYS.between(t.getArrivalDate(), t.getDepartureDate()) + 1)
                    .max().orElse(0);
        }

        // nejvyšší počet cest do jednoho státu
        int mostVisitsToOneCountry() {
            return trips.stream()
                    .collect(Collectors.groupingBy(t -> t.getCountry().getIsoCode(), Collectors.counting()))
                    .values().stream().mapToInt(Long::intValue).max().orElse(0);
        }

        int diaryEntries() {
            return trips.stream().mapToInt(t -> t.getEntries().size()).sum();
        }

        // cesty (alespoň MIN_DIARY_TRIP_DAYS dní), které mají zápisek pro každý den
        int completeDiaryTrips() {
            return (int) trips.stream().filter(t -> {
                long days = ChronoUnit.DAYS.between(t.getArrivalDate(), t.getDepartureDate()) + 1;
                long described = t.getEntries().stream().map(TripEntry::getEntryDate).distinct().count();
                return days >= MIN_DIARY_TRIP_DAYS && described >= days;
            }).count();
        }

        int expensesRecorded() {
            return trips.stream().mapToInt(t -> t.getExpenses().size()).sum();
        }

        int expenseTrips() {
            return (int) trips.stream().filter(t -> !t.getExpenses().isEmpty()).count();
        }

        // sny ze seznamu přání, které splnila některá cesta
        int dreamsFulfilled() {
            return (int) wishlist.stream().filter(w -> trips.stream().anyMatch(w::isFulfilledBy)).count();
        }

        // různá města z deníku; stejný název v jiném státě je jiné město
        int citiesVisited() {
            return (int) trips.stream()
                    .flatMap(t -> t.getEntries().stream()
                            .filter(e -> e.getPlaceName() != null)
                            .map(e -> t.getCountry().getIsoCode() + ":" + e.getPlaceName().toLowerCase(Locale.ROOT)))
                    .distinct().count();
        }
    }

    // vrací všechny úspěchy s aktuálním pokrokem, datem získání a vzácností
    @Transactional
    public List<AchievementDto> getAchievementsForUser(Long userId) {
        User user = userRepository.findById(userId).orElseThrow();
        // nové druhy úspěchů se doplní i uživatelům, kteří od jejich přidání nic nezměnili
        syncAchievements(user);

        Progress progress = loadProgress(userId);
        Map<String, UserAchievement> earned = userAchievementRepository.findByUserId(userId).stream()
                .collect(Collectors.toMap(ua -> ua.getAchievement().getCode(), Function.identity()));
        Map<String, Double> rarity = holdersPercentByCode();

        return achievementRepository.findAll().stream()
                .map(a -> {
                    UserAchievement ua = earned.get(a.getCode());
                    AchievementDto dto = toDto(a, calculateProgress(a, progress), ua == null ? null : ua.getEarnedAt(),
                            rarity.getOrDefault(a.getCode(), 0.0));
                    if (ua != null) {
                        dto.setSharedAt(ua.getSharedAt());
                        dto.setShareNote(ua.getShareNote());
                    }
                    return dto;
                })
                .collect(Collectors.toList());
    }

    // sdílení získaného úspěchu do přehledu Aktivita s volitelným popiskem (opakovaně = úprava popisku)
    @Transactional
    public List<AchievementDto> share(Long userId, String code, String note) {
        UserAchievement earned = userAchievementRepository.findByUserIdAndAchievementCode(userId, code)
                .orElseThrow(() -> new IllegalArgumentException("Only an earned achievement can be shared"));
        String text = note == null || note.isBlank() ? null : note.strip();
        if (text != null && text.length() > SHARE_NOTE_MAX) {
            throw new IllegalArgumentException("Share note must be at most " + SHARE_NOTE_MAX + " characters");
        }
        earned.share(text);
        return getAchievementsForUser(userId);
    }

    @Transactional
    public List<AchievementDto> unshare(Long userId, String code) {
        userAchievementRepository.findByUserIdAndAchievementCode(userId, code).ifPresent(UserAchievement::unshare);
        return getAchievementsForUser(userId);
    }

    // srovná uložené úspěchy se stavem dat a vrátí ty, které uživatel právě získal
    @Transactional
    public List<AchievementDto> syncAchievements(User user) {
        Progress progress = loadProgress(user.getId());
        Map<String, UserAchievement> stored = userAchievementRepository.findByUserId(user.getId()).stream()
                .collect(Collectors.toMap(ua -> ua.getAchievement().getCode(), Function.identity()));

        List<AchievementDto> newlyUnlocked = new ArrayList<>();
        for (Achievement achievement : achievementRepository.findAll()) {
            int value = calculateProgress(achievement, progress);
            boolean fulfilled = value >= achievement.getRequirementValue();
            UserAchievement existing = stored.get(achievement.getCode());

            if (fulfilled && existing == null) {
                UserAchievement saved = userAchievementRepository.save(new UserAchievement(user, achievement));
                newlyUnlocked.add(toDto(achievement, value, saved.getEarnedAt(), 0.0));
            } else if (!fulfilled && existing != null) {
                // uživatel podmínku přestal splňovat (smazal cestu, fotku nebo přítele)
                userAchievementRepository.delete(existing);
            }
        }
        return newlyUnlocked;
    }

    // naplánované cesty (příjezd v budoucnu) se do úspěchů započítají, až začnou
    private Progress loadProgress(Long userId) {
        LocalDate today = LocalDate.now();
        List<UserVisitedCountry> allTrips = visitedCountryRepository.findByUserId(userId);
        return new Progress(
                allTrips.stream().filter(t -> !t.getArrivalDate().isAfter(today)).toList(),
                photoRepository.countByVisitUserIdAndContentTypeStartingWith(userId, "image/"),
                routeRepository.countTravelledRoutes(userId, today),
                followRepository.countFriendsOf(userId),
                wishlistRepository.findByUserIdOrderByCreatedAtDesc(userId),
                likeRepository.countByVisitUserId(userId),
                commentRepository.countWrittenOnOthers(userId),
                packedTrips(allTrips),
                new Extras(quizRepository.countByUserId(userId), quizRepository.countPerfect(userId),
                        quizRepository.sumCorrect(userId), challengeRepository.countByUserId(userId),
                        photoRepository.countByVisitUserIdAndContentTypeStartingWith(userId, "video/")));
    }

    // cesty s celým sbaleným seznamem (alespoň MIN_PACKING_ITEMS položek); počítají se i naplánované,
    // protože balí se právě před cestou
    static long packedTrips(List<UserVisitedCountry> trips) {
        return trips.stream().filter(t -> t.getPackingItems().size() >= MIN_PACKING_ITEMS
                && t.getPackingItems().stream().allMatch(PackingItem::isPacked)).count();
    }

    static int calculateProgress(Achievement achievement, Progress progress) {
        return switch (achievement.getType()) {
            case TOTAL_COUNTRIES -> progress.countries().size();
            case CONTINENT_COUNTRIES -> {
                Set<Continent> targets = achievement.getTargetContinentSet();
                yield (int) progress.countries().stream().filter(c -> targets.contains(c.getContinent())).count();
            }
            case CONTINENTS_VISITED -> (int) progress.countries().stream().map(Country::getContinent).distinct().count();
            case TRIPS_TOTAL -> progress.trips().size();
            case PHOTOS_UPLOADED -> (int) progress.photos();
            case LONGEST_TRIP_DAYS -> progress.longestTripDays();
            case REPEAT_VISITS -> progress.mostVisitsToOneCountry();
            case ROUTES_COMPLETED -> (int) progress.completedRoutes();
            case FRIENDS -> (int) progress.friends();
            case DIARY_ENTRIES -> progress.diaryEntries();
            case DIARY_COMPLETE_TRIPS -> progress.completeDiaryTrips();
            case CITIES_VISITED -> progress.citiesVisited();
            case WISHLIST_SIZE -> progress.wishlist().size();
            case DREAMS_FULFILLED -> progress.dreamsFulfilled();
            case LIKES_RECEIVED -> (int) progress.likesReceived();
            case COMMENTS_WRITTEN -> (int) progress.commentsWritten();
            case EXPENSES_RECORDED -> progress.expensesRecorded();
            case EXPENSE_TRIPS -> progress.expenseTrips();
            case PACKED_TRIPS -> (int) progress.packedTrips();
            case QUIZ_ROUNDS -> (int) progress.extras().quizRounds();
            case QUIZ_PERFECT -> (int) progress.extras().quizPerfect();
            case QUIZ_CORRECT -> (int) progress.extras().quizCorrect();
            case CHALLENGES_COMPLETED -> (int) progress.extras().challenges();
            case VIDEOS_UPLOADED -> (int) progress.extras().videos();
        };
    }

    // podíl uživatelů s daným úspěchem v procentech
    private Map<String, Double> holdersPercentByCode() {
        long users = Math.max(userRepository.count(), 1);
        Map<String, Double> result = new HashMap<>();
        for (Object[] row : userAchievementRepository.countHoldersByCode()) {
            result.put((String) row[0], Math.round(((Long) row[1]) * 1000.0 / users) / 10.0);
        }
        return result;
    }

    private AchievementDto toDto(Achievement achievement, int progress, LocalDateTime earnedAt, double holdersPercent) {
        return new AchievementDto(
                achievement.getCode(),
                achievement.getType().name(),
                progress >= achievement.getRequirementValue(),
                achievement.getRequirementValue(),
                progress,
                earnedAt,
                holdersPercent
        );
    }
}
