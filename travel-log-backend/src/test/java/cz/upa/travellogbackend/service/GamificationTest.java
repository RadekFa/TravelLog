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
        var breakdown = new GamificationDtos.Breakdown(5, 4, 6, 3, 500);
        // 5*100 + 4*250 + 6*25 + 3*75 + 100*5 (fotek se započítá nejvýše 100)
        assertEquals(500 + 1000 + 150 + 225 + 500, GamificationService.xpFor(breakdown));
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
        var level = GamificationService.levelOf(new GamificationDtos.Breakdown(1, 1, 1, 1, 0));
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
                trip(france, "2026-01-01", "2026-01-01")), 12, 2, 4);

        assertEquals(4, AchievementService.calculateProgress(achievement(AchievementType.TRIPS_TOTAL, 10), progress));
        assertEquals(12, AchievementService.calculateProgress(achievement(AchievementType.PHOTOS_UPLOADED, 10), progress));
        assertEquals(20, AchievementService.calculateProgress(achievement(AchievementType.LONGEST_TRIP_DAYS, 14), progress));
        assertEquals(3, AchievementService.calculateProgress(achievement(AchievementType.REPEAT_VISITS, 3), progress));
        assertEquals(2, AchievementService.calculateProgress(achievement(AchievementType.ROUTES_COMPLETED, 1), progress));
        assertEquals(4, AchievementService.calculateProgress(achievement(AchievementType.FRIENDS, 5), progress));
        assertEquals(2, AchievementService.calculateProgress(achievement(AchievementType.TOTAL_COUNTRIES, 1), progress));
    }
}
