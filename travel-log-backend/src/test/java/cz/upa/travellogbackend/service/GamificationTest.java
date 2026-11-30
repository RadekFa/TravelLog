package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.GamificationDtos;
import cz.upa.travellogbackend.model.*;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

// výpočet bodů a úrovní a pokroku k novým druhům úspěchů
class GamificationTest {

    private static Country country(String iso, Continent continent) {
        Country country = new Country();
        country.setIsoCode(iso);
        country.setContinent(continent);
        return country;
    }

    private static UserVisitedCountry trip(Country country, String from, String to) {
        UserVisitedCountry trip = new UserVisitedCountry();
        trip.setCountry(country);
        trip.setArrivalDate(LocalDate.parse(from));
        trip.setDepartureDate(LocalDate.parse(to));
        return trip;
    }

    private static Achievement achievement(AchievementType type, int requirement) {
        Achievement achievement = new Achievement();
        achievement.setType(type);
        achievement.setRequirementValue(requirement);
        return achievement;
    }

    @Test
    void xp_CombinesAllActivitiesAndCapsPhotos() {
        var breakdown = new GamificationDtos.Breakdown(5, 4, 6, 3, 500, 0, 0, 0, 0);
        // 5*100 + 4*250 + 6*25 + 3*75 + 100*5 (fotek se započítá nejvýše 100)
        assertEquals(500 + 1000 + 150 + 225 + 500, GamificationService.xpFor(breakdown));
    }

    @Test
    void xp_DiaryEntriesAreCappedCitiesAreNot() {
        // 250 zápisků se započítá jen do 200 (po 10 XP), každé město 20 XP
        assertEquals(2000 + 30 * 20, GamificationService.xpFor(new GamificationDtos.Breakdown(0, 0, 0, 0, 0, 250, 30, 0, 0)));
    }

    private static TripEntry entry(String date, String place) {
        TripEntry entry = new TripEntry();
        entry.setEntryDate(LocalDate.parse(date));
        entry.setPlaceName(place);
        return entry;
    }

    @Test
    void achievementProgress_Diary() {
        Country portugal = country("pt", Continent.EU);
        Country spain = country("es", Continent.EU);
        // tři dny, tři popsané dny (dva zápisky v jeden den) → kompletní deník
        UserVisitedCountry complete = trip(portugal, "2025-04-01", "2025-04-03");
        List.of(entry("2025-04-01", "Lisabon"), entry("2025-04-02", "Sintra"), entry("2025-04-02", null),
                entry("2025-04-03", "LISABON")).forEach(complete::addEntry);
        // chybí jeden den → nekompletní; stejný název ve Španělsku je jiné město
        UserVisitedCountry partial = trip(spain, "2025-05-01", "2025-05-03");
        List.of(entry("2025-05-01", "Lisabon"), entry("2025-05-03", "Madrid")).forEach(partial::addEntry);
        // jednodenní výlet se do kompletních deníků nepočítá
        UserVisitedCountry dayTrip = trip(spain, "2025-06-01", "2025-06-01");
        dayTrip.addEntry(entry("2025-06-01", null));

        var progress = new AchievementService.Progress(List.of(complete, partial, dayTrip), 0, 0, 0, List.of(), 0, 0, 0, AchievementService.Extras.NONE);
        assertEquals(7, AchievementService.calculateProgress(achievement(AchievementType.DIARY_ENTRIES, 1), progress));
        assertEquals(1, AchievementService.calculateProgress(achievement(AchievementType.DIARY_COMPLETE_TRIPS, 1), progress));
        assertEquals(4, AchievementService.calculateProgress(achievement(AchievementType.CITIES_VISITED, 5), progress));
    }

    private static WishlistItem wish(Country country, String addedOn) {
        WishlistItem item = new WishlistItem(new User(), country);
        item.setCreatedAt(LocalDate.parse(addedOn).atTime(18, 30));
        return item;
    }

    @Test
    void achievementProgress_DreamsCountOnlyTripsAfterWish() {
        Country japan = country("jp", Continent.AS);
        Country peru = country("pe", Continent.SA);
        Country iceland = country("is", Continent.EU);
        // Japonsko: cesta před přidáním na seznam sen nesplní, pozdější ano (i v den přidání)
        UserVisitedCountry oldJapan = trip(japan, "2024-04-01", "2024-04-10");
        UserVisitedCountry newJapan = trip(japan, "2026-03-15", "2026-03-25");
        // Peru: cesta jen před přáním; Island: bez cesty
        UserVisitedCountry oldPeru = trip(peru, "2025-01-01", "2025-01-12");
        List<WishlistItem> wishlist = List.of(wish(japan, "2026-03-15"), wish(peru, "2025-06-01"), wish(iceland, "2025-06-01"));

        var progress = new AchievementService.Progress(List.of(oldJapan, newJapan, oldPeru), 0, 0, 0, wishlist, 0, 0, 0, AchievementService.Extras.NONE);
        assertEquals(3, AchievementService.calculateProgress(achievement(AchievementType.WISHLIST_SIZE, 5), progress));
        assertEquals(1, AchievementService.calculateProgress(achievement(AchievementType.DREAMS_FULFILLED, 1), progress));
        LocalDate today = LocalDate.parse("2026-11-28");
        assertEquals(LocalDate.parse("2026-03-15"), WishlistService.fulfilledOn(wishlist.get(0), List.of(oldJapan, newJapan), today));
        assertNull(WishlistService.fulfilledOn(wishlist.get(1), List.of(oldPeru), today));
        // naplánovaná cesta, která ještě nezačala, sen nesplní
        assertNull(WishlistService.fulfilledOn(wishlist.get(2), List.of(trip(iceland, "2027-01-10", "2027-01-15")), today));
    }

    @Test
    void achievementProgress_Expenses() {
        Country italy = country("it", Continent.EU);
        UserVisitedCountry rome = trip(italy, "2025-09-01", "2025-09-07");
        UserVisitedCountry milan = trip(italy, "2025-10-01", "2025-10-03");
        UserVisitedCountry venice = trip(italy, "2025-11-01", "2025-11-02");
        for (int i = 0; i < 3; i++) rome.addExpense(new TripExpense());
        milan.addExpense(new TripExpense());
        var progress = new AchievementService.Progress(List.of(rome, milan, venice), 0, 0, 0, List.of(), 0, 0, 0, AchievementService.Extras.NONE);
        assertEquals(4, AchievementService.calculateProgress(achievement(AchievementType.EXPENSES_RECORDED, 20), progress));
        assertEquals(2, AchievementService.calculateProgress(achievement(AchievementType.EXPENSE_TRIPS, 5), progress));
    }

    private static PackingItem packing(boolean packed) {
        PackingItem item = new PackingItem();
        item.setPacked(packed);
        return item;
    }

    @Test
    void achievementProgress_PackedTrips() {
        Country spain = country("es", Continent.EU);
        UserVisitedCountry packedAll = trip(spain, "2025-07-01", "2025-07-08");
        UserVisitedCountry halfPacked = trip(spain, "2025-08-01", "2025-08-08");
        UserVisitedCountry tooShort = trip(spain, "2025-09-01", "2025-09-02");
        for (int i = 0; i < 5; i++) packedAll.addPackingItem(packing(true));
        for (int i = 0; i < 5; i++) halfPacked.addPackingItem(packing(i % 2 == 0));
        for (int i = 0; i < 3; i++) tooShort.addPackingItem(packing(true));
        // započítá se jen seznam s alespoň 5 položkami, všemi sbalenými
        assertEquals(1, AchievementService.packedTrips(List.of(packedAll, halfPacked, tooShort)));
        var progress = new AchievementService.Progress(List.of(), 0, 0, 0, List.of(), 0, 0, 1, AchievementService.Extras.NONE);
        assertEquals(1, AchievementService.calculateProgress(achievement(AchievementType.PACKED_TRIPS, 1), progress));
    }

    @Test
    void achievementProgress_QuizAndChallenges() {
        var progress = new AchievementService.Progress(List.of(), 0, 0, 0, List.of(), 0, 0, 0,
                new AchievementService.Extras(26, 2, 210, 6, 3));
        assertEquals(26, AchievementService.calculateProgress(achievement(AchievementType.QUIZ_ROUNDS, 25), progress));
        assertEquals(2, AchievementService.calculateProgress(achievement(AchievementType.QUIZ_PERFECT, 1), progress));
        assertEquals(210, AchievementService.calculateProgress(achievement(AchievementType.QUIZ_CORRECT, 200), progress));
        assertEquals(3, AchievementService.calculateProgress(achievement(AchievementType.VIDEOS_UPLOADED, 10), progress));
        assertEquals(6, AchievementService.calculateProgress(achievement(AchievementType.CHALLENGES_COMPLETED, 5), progress));
        assertEquals(4 * 50, GamificationService.xpFor(new GamificationDtos.Breakdown(0, 0, 0, 0, 0, 0, 0, 0, 4)));
    }

    @Test
    void challenges_WeeklySelectionRotatesAndStreakCountsConsecutiveWeeks() {
        java.time.LocalDate monday = java.time.LocalDate.parse("2026-11-30");
        assertEquals(monday, ChallengeService.weekStart(java.time.LocalDate.parse("2026-12-06")));
        var thisWeek = ChallengeService.weeklyFor(monday).stream().map(ChallengeService.Definition::code).toList();
        var nextWeek = ChallengeService.weeklyFor(monday.plusWeeks(1)).stream().map(ChallengeService.Definition::code).toList();
        assertEquals(3, thisWeek.size());
        assertEquals(3, new java.util.HashSet<>(thisWeek).size());
        assertNotEquals(thisWeek, nextWeek);
        assertEquals(thisWeek, ChallengeService.weeklyFor(monday).stream().map(ChallengeService.Definition::code).toList());
        // série: tento týden ještě nic, ale tři předchozí týdny ano
        var weeks = java.util.Set.of(monday.minusWeeks(1), monday.minusWeeks(2), monday.minusWeeks(3), monday.minusWeeks(5));
        assertEquals(3, ChallengeService.streak(weeks, monday));
        assertEquals(0, ChallengeService.streak(java.util.Set.of(monday.minusWeeks(2)), monday));
    }

    @Test
    void xp_FulfilledDreamsAreWorthFifty() {
        assertEquals(3 * 50, GamificationService.xpFor(new GamificationDtos.Breakdown(0, 0, 0, 0, 0, 0, 0, 3, 0)));
    }

    @Test
    void level_EachLevelCostsHundredMoreThanPrevious() {
        assertEquals(1, GamificationService.levelFor(0));
        assertEquals(1, GamificationService.levelFor(99));
        assertEquals(2, GamificationService.levelFor(100));
        assertEquals(3, GamificationService.levelFor(300));
        assertEquals(6, GamificationService.levelFor(2099));
        assertEquals(7, GamificationService.levelFor(2100));
        assertEquals(300, GamificationService.xpForLevel(3) - GamificationService.xpForLevel(2) + 100);
    }

    @Test
    void rank_DependsOnLevel() {
        assertEquals("newcomer", GamificationService.rankFor(1));
        assertEquals("tourist", GamificationService.rankFor(3));
        assertEquals("traveler", GamificationService.rankFor(9));
        assertEquals("explorer", GamificationService.rankFor(10));
        assertEquals("legend", GamificationService.rankFor(42));
    }

    @Test
    void levelOf_ReturnsBoundsOfCurrentLevel() {
        var level = GamificationService.levelOf(new GamificationDtos.Breakdown(1, 1, 1, 1, 0, 0, 0, 0, 0));
        assertEquals(450, level.xp());
        assertEquals(3, level.level());
        assertEquals(300, level.levelStartXp());
        assertEquals(600, level.nextLevelXp());
    }

    @Test
    void achievementProgress_NewTypes() {
        Country france = country("fr", Continent.EU);
        Country japan = country("jp", Continent.AS);
        var progress = new AchievementService.Progress(List.of(
                trip(france, "2024-05-01", "2024-05-03"),
                trip(france, "2025-07-01", "2025-07-20"),
                trip(japan, "2025-10-01", "2025-10-05"),
                trip(france, "2026-01-01", "2026-01-01")), 12, 2, 4, List.of(), 0, 0, 0, AchievementService.Extras.NONE);

        assertEquals(4, AchievementService.calculateProgress(achievement(AchievementType.TRIPS_TOTAL, 10), progress));
        assertEquals(12, AchievementService.calculateProgress(achievement(AchievementType.PHOTOS_UPLOADED, 10), progress));
        assertEquals(20, AchievementService.calculateProgress(achievement(AchievementType.LONGEST_TRIP_DAYS, 14), progress));
        assertEquals(3, AchievementService.calculateProgress(achievement(AchievementType.REPEAT_VISITS, 3), progress));
        assertEquals(2, AchievementService.calculateProgress(achievement(AchievementType.ROUTES_COMPLETED, 1), progress));
        assertEquals(4, AchievementService.calculateProgress(achievement(AchievementType.FRIENDS, 5), progress));
        assertEquals(2, AchievementService.calculateProgress(achievement(AchievementType.TOTAL_COUNTRIES, 1), progress));

        var social = new AchievementService.Progress(List.of(), 0, 0, 0, List.of(), 12, 3, 0, AchievementService.Extras.NONE);
        assertEquals(12, AchievementService.calculateProgress(achievement(AchievementType.LIKES_RECEIVED, 10), social));
        assertEquals(3, AchievementService.calculateProgress(achievement(AchievementType.COMMENTS_WRITTEN, 10), social));
    }
}
