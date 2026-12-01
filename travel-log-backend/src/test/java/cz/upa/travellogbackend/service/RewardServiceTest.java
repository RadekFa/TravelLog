package cz.upa.travellogbackend.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.HashSet;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class RewardServiceTest {

    @Test
    void streak_CountsConsecutiveDaysEndingAtGivenDay() {
        LocalDate today = LocalDate.of(2026, 12, 1);
        Set<LocalDate> days = Set.of(today, today.minusDays(1), today.minusDays(2), today.minusDays(4));
        assertEquals(3, RewardService.streakEnding(days, today));
        assertEquals(2, RewardService.streakEnding(days, today.minusDays(1)));
        assertEquals(0, RewardService.streakEnding(days, today.minusDays(3)));
        assertEquals(0, RewardService.streakEnding(Set.of(), today));
    }

    @Test
    void dailyQuests_AreThreeDistinctAndStableForTheDay() {
        LocalDate day = LocalDate.of(2026, 12, 1);
        var first = RewardService.questsOf(day);
        assertEquals(3, first.size());
        assertEquals(3, new HashSet<>(first).size());
        assertEquals(first, RewardService.questsOf(day), "the same day always gives the same quests");
        // během týdne se výběr mění
        Set<String> seen = new HashSet<>();
        for (int i = 0; i < 7; i++) RewardService.questsOf(day.plusDays(i)).forEach(q -> seen.add(q.code()));
        assertTrue(seen.size() > 3);
    }

    @Test
    void wheel_HasWeightForEverySegment() {
        assertEquals(RewardService.WHEEL_SEGMENTS.size(), RewardService.WHEEL_WEIGHTS.length);
        assertEquals(7, RewardService.CHECKIN_REWARDS.size());
    }
}
