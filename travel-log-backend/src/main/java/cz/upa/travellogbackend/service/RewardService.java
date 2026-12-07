package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.RewardDtos;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.MileTransaction;
import cz.upa.travellogbackend.model.MileTransaction.Reason;
import cz.upa.travellogbackend.model.RewardPurchase;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.MileTransactionRepository;
import cz.upa.travellogbackend.repository.RewardPurchaseRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.LocalDate;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

/*
odměny za pravidelné návštěvy: cestovatelské míle (vlastní měna, XP pro úroveň se nemění)
- denní odměna: jednou denně, v sedmidenním cyklu roste; vynechaný den sérii vynuluje
- kolo štěstí: jedno točení denně zdarma (další za míle v obchodě), výsledek losuje server
- denní úkoly: tři úkoly dne podle data, splnění se zjišťuje z dat aplikace, odměnu je třeba vyzvednout
- obchod: ukázkové kupony (bez skutečných partnerů) a extra točení
*/
@Service
public class RewardService {

    private static final Logger logger = LoggerFactory.getLogger(RewardService.class);

    static final List<Integer> CHECKIN_REWARDS = List.of(10, 15, 20, 25, 30, 40, 60);
    // výseče kola a jejich váhy (vyšší výhra = menší šance; 0 = „zkus zítra“)
    static final List<Integer> WHEEL_SEGMENTS = List.of(5, 10, 15, 20, 30, 50, 100, 0);
    static final int[] WHEEL_WEIGHTS = {22, 22, 18, 14, 10, 6, 3, 5};
    static final int QUEST_REWARD = 20;
    static final int QUEST_BONUS = 30;
    static final int QUESTS_PER_DAY = 3;
    static final int VOUCHER_VALID_DAYS = 90;

    // denní úkol: kód (text ve frontendu), metrika z výzev a cíl
    record QuestDefinition(String code, ChallengeService.Metric metric, int target) {}

    static final List<QuestDefinition> QUEST_POOL = List.of(
            new QuestDefinition("like_trip", ChallengeService.Metric.LIKES, 1),
            new QuestDefinition("comment", ChallengeService.Metric.COMMENTS, 1),
            new QuestDefinition("quiz", ChallengeService.Metric.QUIZ_ROUNDS, 1),
            new QuestDefinition("diary", ChallengeService.Metric.DIARY_ENTRIES, 1),
            new QuestDefinition("wishlist", ChallengeService.Metric.WISHLIST, 1),
            new QuestDefinition("photo", ChallengeService.Metric.PHOTOS, 1)
    );

    // odměny v obchodě: kupon (ukázkový kód s platností), nebo extra točení kola
    enum ShopReward {
        ESIM_1GB("esim_1gb", 250, "VOUCHER"),
        FLIGHT_5("flight_5", 300, "VOUCHER"),
        INSURANCE_15("insurance_15", 350, "VOUCHER"),
        HOTEL_10("hotel_10", 400, "VOUCHER"),
        FLIGHT_10("flight_10", 550, "VOUCHER"),
        LOUNGE("lounge", 1500, "VOUCHER"),
        EXTRA_SPIN("extra_spin", 60, "SPIN");

        final String code;
        final int cost;
        final String kind;

        ShopReward(String code, int cost, String kind) {
            this.code = code;
            this.cost = cost;
            this.kind = kind;
        }

        static ShopReward of(String code) {
            return Arrays.stream(values()).filter(r -> r.code.equals(code)).findFirst()
                    .orElseThrow(() -> new NotFoundException("Reward not found"));
        }
    }

    private final MileTransactionRepository transactions;
    private final RewardPurchaseRepository purchases;
    private final UserRepository userRepository;
    private final ChallengeService challengeService;
    private final Random random = new SecureRandom();

    public RewardService(MileTransactionRepository transactions, RewardPurchaseRepository purchases,
                         UserRepository userRepository, ChallengeService challengeService) {
        this.transactions = transactions;
        this.purchases = purchases;
        this.userRepository = userRepository;
        this.challengeService = challengeService;
    }

    @Transactional(readOnly = true)
    public RewardDtos.Overview overview(String email, UserTime time) {
        return overview(findUser(email), time.today(), time);
    }

    // denní odměna: den v cyklu podle série končící včera
    @Transactional
    public RewardDtos.Overview checkin(String email, UserTime time) {
        User me = findUser(email);
        LocalDate today = time.today();
        if (transactions.existsByUserIdAndReasonAndRef(me.getId(), Reason.CHECKIN, today.toString())) {
            throw new IllegalArgumentException("Daily reward already claimed");
        }
        int day = streakEnding(checkinDays(me), today.minusDays(1)) % CHECKIN_REWARDS.size() + 1;
        transactions.save(new MileTransaction(me, CHECKIN_REWARDS.get(day - 1), Reason.CHECKIN, today.toString()));
        return overview(me, today, time);
    }

    // kolo štěstí: výseč losuje server podle vah
    @Transactional
    public RewardDtos.SpinResult spin(String email, UserTime time) {
        User me = findUser(email);
        LocalDate today = time.today();
        int used = spinsToday(me, today);
        if (used >= allowedSpins(me, today, time)) {
            throw new IllegalArgumentException("No spins left today");
        }
        int segment = drawSegment();
        int amount = WHEEL_SEGMENTS.get(segment);
        transactions.save(new MileTransaction(me, amount, Reason.WHEEL, today + "#" + (used + 1)));
        return new RewardDtos.SpinResult(segment, amount, overview(me, today, time));
    }

    @Transactional
    public RewardDtos.Overview claimQuest(String email, String code, UserTime time) {
        User me = findUser(email);
        LocalDate today = time.today();
        QuestDefinition quest = questsOf(today).stream().filter(q -> q.code().equals(code)).findFirst()
                .orElseThrow(() -> new IllegalArgumentException("Quest is not available today"));
        if (progress(me, quest, today, time) < quest.target()) {
            throw new IllegalArgumentException("Quest is not completed yet");
        }
        String ref = today + ":" + code;
        if (transactions.existsByUserIdAndReasonAndRef(me.getId(), Reason.QUEST, ref)) {
            throw new IllegalArgumentException("Quest reward already claimed");
        }
        transactions.save(new MileTransaction(me, QUEST_REWARD, Reason.QUEST, ref));
        return overview(me, today, time);
    }

    // bonus za všechny tři vyzvednuté úkoly dne
    @Transactional
    public RewardDtos.Overview claimQuestBonus(String email, UserTime time) {
        User me = findUser(email);
        LocalDate today = time.today();
        boolean allClaimed = questsOf(today).stream()
                .allMatch(q -> transactions.existsByUserIdAndReasonAndRef(me.getId(), Reason.QUEST, today + ":" + q.code()));
        if (!allClaimed || transactions.existsByUserIdAndReasonAndRef(me.getId(), Reason.QUEST_BONUS, today.toString())) {
            throw new IllegalArgumentException("Quest bonus is not available");
        }
        transactions.save(new MileTransaction(me, QUEST_BONUS, Reason.QUEST_BONUS, today.toString()));
        return overview(me, today, time);
    }

    @Transactional
    public RewardDtos.Overview buy(String email, String code, UserTime time) {
        User me = findUser(email);
        ShopReward reward = ShopReward.of(code);
        if (transactions.balanceOf(me.getId()) < reward.cost) {
            throw new IllegalArgumentException("Not enough miles");
        }
        boolean voucher = "VOUCHER".equals(reward.kind);
        LocalDate today = time.today();
        RewardPurchase purchase = purchases.save(new RewardPurchase(me, reward.code, reward.cost,
                voucher ? voucherCode() : null, voucher ? today.plusDays(VOUCHER_VALID_DAYS) : null));
        transactions.save(new MileTransaction(me, -reward.cost, Reason.PURCHASE, "purchase:" + purchase.getId()));
        logger.info("User {} bought reward {} for {} miles", me.getId(), reward.code, reward.cost);
        return overview(me, today, time);
    }

    private RewardDtos.Overview overview(User me, LocalDate today, UserTime time) {
        Set<LocalDate> days = checkinDays(me);
        boolean claimedToday = days.contains(today);
        int streak = claimedToday ? streakEnding(days, today) : streakEnding(days, today.minusDays(1));
        // den v cyklu: dnes vyzvednutý, nebo ten, který se vyzvedne
        int day = claimedToday ? (streak - 1) % CHECKIN_REWARDS.size() + 1 : streak % CHECKIN_REWARDS.size() + 1;
        RewardDtos.Checkin checkin = new RewardDtos.Checkin(claimedToday, streak, day, CHECKIN_REWARDS);

        int spinsLeft = Math.max(0, allowedSpins(me, today, time) - spinsToday(me, today));

        Set<String> claimedQuests = new HashSet<>(transactions.findRefs(me.getId(), Reason.QUEST));
        List<RewardDtos.Quest> quests = questsOf(today).stream().map(q -> {
            long progress = Math.min(progress(me, q, today, time), q.target());
            return new RewardDtos.Quest(q.code(), q.target(), progress, progress >= q.target(),
                    claimedQuests.contains(today + ":" + q.code()), QUEST_REWARD);
        }).toList();
        boolean bonusClaimed = transactions.existsByUserIdAndReasonAndRef(me.getId(), Reason.QUEST_BONUS, today.toString());
        boolean bonusAvailable = !bonusClaimed && quests.stream().allMatch(RewardDtos.Quest::claimed);

        List<RewardDtos.ShopItem> shop = Arrays.stream(ShopReward.values())
                .map(r -> new RewardDtos.ShopItem(r.code, r.cost, r.kind)).toList();
        List<RewardDtos.Purchase> bought = purchases.findByUserIdOrderByCreatedAtDesc(me.getId()).stream()
                .filter(p -> p.getVoucherCode() != null)
                .map(p -> new RewardDtos.Purchase(p.getId(), p.getRewardCode(), p.getVoucherCode(), p.getCreatedAt(), p.getValidUntil()))
                .toList();

        boolean claimable = !claimedToday || spinsLeft > 0 || bonusAvailable
                || quests.stream().anyMatch(q -> q.completed() && !q.claimed());
        return new RewardDtos.Overview(transactions.balanceOf(me.getId()), checkin,
                new RewardDtos.Wheel(spinsLeft, WHEEL_SEGMENTS), quests,
                new RewardDtos.QuestBonus(QUEST_BONUS, bonusAvailable, bonusClaimed), shop, bought, claimable);
    }

    // tři úkoly dne: stejné pro všechny uživatele, každý den jiný výběr
    static List<QuestDefinition> questsOf(LocalDate day) {
        List<QuestDefinition> pool = new ArrayList<>(QUEST_POOL);
        Collections.shuffle(pool, new Random(day.toEpochDay()));
        return pool.subList(0, QUESTS_PER_DAY);
    }

    private long progress(User me, QuestDefinition quest, LocalDate today, UserTime time) {
        return challengeService.progress(me.getId(), quest.metric(), today, today.plusDays(1), time);
    }

    private Set<LocalDate> checkinDays(User me) {
        Set<LocalDate> days = new HashSet<>();
        transactions.findRefs(me.getId(), Reason.CHECKIN).forEach(ref -> days.add(LocalDate.parse(ref)));
        return days;
    }

    // počet dní v řadě končících daným dnem
    static int streakEnding(Set<LocalDate> days, LocalDate last) {
        int streak = 0;
        for (LocalDate d = last; days.contains(d); d = d.minusDays(1)) streak++;
        return streak;
    }

    private int spinsToday(User me, LocalDate today) {
        String prefix = today + "#";
        return (int) transactions.findRefs(me.getId(), Reason.WHEEL).stream().filter(ref -> ref.startsWith(prefix)).count();
    }

    // jedno točení denně zdarma a k tomu dnes koupená extra točení
    private int allowedSpins(User me, LocalDate today, UserTime time) {
        return 1 + (int) purchases.countByUserIdAndRewardCodeAndCreatedAtGreaterThanEqual(
                me.getId(), ShopReward.EXTRA_SPIN.code, time.startOf(today));
    }

    private int drawSegment() {
        int total = Arrays.stream(WHEEL_WEIGHTS).sum();
        int roll = random.nextInt(total);
        for (int i = 0; i < WHEEL_WEIGHTS.length; i++) {
            roll -= WHEEL_WEIGHTS[i];
            if (roll < 0) return i;
        }
        return WHEEL_WEIGHTS.length - 1;
    }

    // ukázkový kód kuponu (bez skutečného partnera)
    private String voucherCode() {
        String alphabet = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
        StringBuilder code = new StringBuilder("TL-");
        for (int i = 0; i < 8; i++) code.append(alphabet.charAt(random.nextInt(alphabet.length())));
        return code.toString();
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
