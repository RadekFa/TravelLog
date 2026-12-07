package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AchievementDto;
import cz.upa.travellogbackend.dto.ChallengeDtos;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserChallenge;
import cz.upa.travellogbackend.repository.UserChallengeRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import jakarta.persistence.EntityManager;
import jakarta.persistence.PersistenceContext;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.DayOfWeek;
import java.time.LocalDate;
import java.time.temporal.TemporalAdjusters;
import java.util.*;

/*
týdenní a měsíční výzvy
- každý týden (od pondělí) platí 3 výzvy vybrané deterministicky podle čísla týdne, stejné pro všechny
- měsíční výzvy platí celý kalendářní měsíc
- pokrok se počítá z dat vzniklých v daném období (zápisky, fotky, kvízy, komentáře…), nic se kvůli němu neukládá
- splnění se uloží (kvůli bodům a sérii) při načtení přehledu, pro aktuální i předchozí období,
  aby se nepromeškalo splnění na konci týdne
*/
@Service
public class ChallengeService {

    public enum Period { WEEK, MONTH }

    enum Metric { DIARY_ENTRIES, PHOTOS, QUIZ_ROUNDS, QUIZ_PERFECT, COMMENTS, LIKES, WISHLIST, EXPENSES, TRIPS, NEW_COUNTRIES }

    record Definition(String code, Period period, int target, Metric metric) {}

    static final int WEEKLY_PER_WEEK = 3;

    static final List<Definition> WEEKLY_POOL = List.of(
            new Definition("write_entries", Period.WEEK, 3, Metric.DIARY_ENTRIES),
            new Definition("play_quiz", Period.WEEK, 3, Metric.QUIZ_ROUNDS),
            new Definition("add_photos", Period.WEEK, 5, Metric.PHOTOS),
            new Definition("comment_friends", Period.WEEK, 2, Metric.COMMENTS),
            new Definition("perfect_quiz", Period.WEEK, 1, Metric.QUIZ_PERFECT),
            new Definition("like_trips", Period.WEEK, 3, Metric.LIKES),
            new Definition("dream_big", Period.WEEK, 1, Metric.WISHLIST),
            new Definition("track_expenses", Period.WEEK, 5, Metric.EXPENSES));

    static final List<Definition> MONTHLY = List.of(
            new Definition("record_trip", Period.MONTH, 1, Metric.TRIPS),
            new Definition("new_country", Period.MONTH, 1, Metric.NEW_COUNTRIES));

    @PersistenceContext
    private EntityManager em;

    private final UserRepository userRepository;
    private final UserChallengeRepository challengeRepository;
    private final AchievementService achievementService;

    public ChallengeService(UserRepository userRepository, UserChallengeRepository challengeRepository, AchievementService achievementService) {
        this.userRepository = userRepository;
        this.challengeRepository = challengeRepository;
        this.achievementService = achievementService;
    }

    static LocalDate weekStart(LocalDate day) {
        return day.with(TemporalAdjusters.previousOrSame(DayOfWeek.MONDAY));
    }

    // výzvy týdne: 3 po sobě jdoucí z poolu, každý další týden posunuté o 3 (pool se tak postupně vystřídá)
    static List<Definition> weeklyFor(LocalDate weekStart) {
        long week = Math.floorDiv(weekStart.toEpochDay() + 3, 7); // epocha začíná čtvrtkem, +3 zarovná na pondělí
        List<Definition> result = new ArrayList<>();
        for (int k = 0; k < WEEKLY_PER_WEEK; k++) {
            result.add(WEEKLY_POOL.get((int) Math.floorMod(week * WEEKLY_PER_WEEK + k, WEEKLY_POOL.size())));
        }
        return result;
    }

    // počet týdnů v řadě (končící tímto nebo minulým týdnem) se splněnou aspoň jednou týdenní výzvou
    static int streak(Set<LocalDate> weeksWithCompletion, LocalDate currentWeek) {
        LocalDate week = weeksWithCompletion.contains(currentWeek) ? currentWeek : currentWeek.minusWeeks(1);
        int streak = 0;
        while (weeksWithCompletion.contains(week)) {
            streak++;
            week = week.minusWeeks(1);
        }
        return streak;
    }

    @Transactional
    public ChallengeDtos.Overview getOverview(String email, UserTime time) {
        User user = userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
        LocalDate today = time.today();
        LocalDate week = weekStart(today);
        LocalDate month = today.withDayOfMonth(1);

        Set<String> stored = new HashSet<>();
        challengeRepository.findByUserId(user.getId()).forEach(c -> stored.add(key(c.getCode(), c.getPeriodStart())));

        // uložení splnění za aktuální i předchozí týden a měsíc
        List<String> newly = new ArrayList<>();
        Map<String, Long> current = new HashMap<>();
        for (LocalDate w : List.of(week, week.minusWeeks(1))) {
            for (Definition d : weeklyFor(w)) record(user, d, w, w.plusWeeks(1), time, stored, newly, w.equals(week) ? current : null);
        }
        for (LocalDate m : List.of(month, month.minusMonths(1))) {
            for (Definition d : MONTHLY) record(user, d, m, m.plusMonths(1), time, stored, newly, m.equals(month) ? current : null);
        }
        List<AchievementDto> unlocked = newly.isEmpty() ? List.of() : achievementService.syncAchievements(user);

        Set<String> weeklyCodes = new HashSet<>();
        WEEKLY_POOL.forEach(d -> weeklyCodes.add(d.code()));
        Set<LocalDate> weeksWithCompletion = new HashSet<>();
        challengeRepository.findByUserId(user.getId()).stream()
                .filter(c -> weeklyCodes.contains(c.getCode()))
                .forEach(c -> weeksWithCompletion.add(c.getPeriodStart()));

        return new ChallengeDtos.Overview(
                weeklyFor(week).stream().map(d -> item(d, current, stored, week)).toList(),
                MONTHLY.stream().map(d -> item(d, current, stored, month)).toList(),
                week.plusDays(6),
                month.plusMonths(1).minusDays(1),
                streak(weeksWithCompletion, week),
                challengeRepository.countByUserId(user.getId()),
                newly,
                unlocked);
    }

    private void record(User user, Definition d, LocalDate from, LocalDate to, UserTime time, Set<String> stored, List<String> newly,
                        Map<String, Long> current) {
        long progress = progress(user.getId(), d.metric(), from, to, time);
        if (current != null) current.put(d.code(), progress);
        String key = key(d.code(), from);
        if (progress >= d.target() && !stored.contains(key)) {
            challengeRepository.save(new UserChallenge(user, d.code(), from));
            stored.add(key);
            newly.add(d.code());
        }
    }

    private ChallengeDtos.Item item(Definition d, Map<String, Long> current, Set<String> stored, LocalDate periodStart) {
        long progress = current.getOrDefault(d.code(), 0L);
        return new ChallengeDtos.Item(d.code(), d.period().name(), d.target(), Math.min(progress, d.target()),
                stored.contains(key(d.code(), periodStart)), GamificationService.XP_CHALLENGE);
    }

    private static String key(String code, LocalDate periodStart) {
        return code + "@" + periodStart;
    }

    // pokrok výzvy = počet záznamů vzniklých v období [from, to) kalendáře uživatele; používají ho i denní úkoly (RewardService)
    long progress(Long userId, Metric metric, LocalDate from, LocalDate to, UserTime time) {
        String jpql = switch (metric) {
            case DIARY_ENTRIES -> "SELECT COUNT(e) FROM TripEntry e WHERE e.visit.user.id = :u AND e.createdAt >= :from AND e.createdAt < :to";
            case PHOTOS -> "SELECT COUNT(p) FROM TripPhoto p WHERE p.visit.user.id = :u AND p.contentType LIKE 'image/%' "
                    + "AND p.createdAt >= :from AND p.createdAt < :to";
            case QUIZ_ROUNDS -> "SELECT COUNT(q) FROM QuizResult q WHERE q.user.id = :u AND q.createdAt >= :from AND q.createdAt < :to";
            case QUIZ_PERFECT -> "SELECT COUNT(q) FROM QuizResult q WHERE q.user.id = :u AND q.score = q.total AND q.createdAt >= :from AND q.createdAt < :to";
            case COMMENTS -> "SELECT COUNT(c) FROM TripComment c WHERE c.user.id = :u AND c.visit.user.id <> :u AND c.createdAt >= :from AND c.createdAt < :to";
            case LIKES -> "SELECT COUNT(l) FROM TripLike l WHERE l.user.id = :u AND l.createdAt >= :from AND l.createdAt < :to";
            case WISHLIST -> "SELECT COUNT(w) FROM WishlistItem w WHERE w.user.id = :u AND w.createdAt >= :from AND w.createdAt < :to";
            case EXPENSES -> "SELECT COUNT(x) FROM TripExpense x WHERE x.visit.user.id = :u AND x.createdAt >= :from AND x.createdAt < :to";
            case TRIPS -> "SELECT COUNT(v) FROM UserVisitedCountry v WHERE v.user.id = :u AND v.createdAt >= :from AND v.createdAt < :to";
            case NEW_COUNTRIES -> null;
        };
        if (metric == Metric.NEW_COUNTRIES) {
            // státy s první návštěvou (příjezdem) v období; naplánované cesty se nepočítají
            return em.createQuery("SELECT COUNT(DISTINCT v.country.isoCode) FROM UserVisitedCountry v WHERE v.user.id = :u " +
                            "AND v.arrivalDate >= :from AND v.arrivalDate < :to AND v.arrivalDate <= :today AND NOT EXISTS (" +
                            "SELECT o.id FROM UserVisitedCountry o WHERE o.user = v.user AND o.country = v.country AND o.arrivalDate < :from)", Long.class)
                    .setParameter("u", userId).setParameter("from", from).setParameter("to", to).setParameter("today", time.today())
                    .getSingleResult();
        }
        return em.createQuery(jpql, Long.class)
                .setParameter("u", userId)
                .setParameter("from", time.startOf(from))
                .setParameter("to", time.startOf(to))
                .getSingleResult();
    }
}
