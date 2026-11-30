package cz.upa.travellogbackend.dto;

import java.time.LocalDate;
import java.util.List;

/**
 výzvy: aktuální týdenní a měsíční výzvy s pokrokem, série týdnů a právě splněné výzvy
 texty výzev překládá frontend podle kódu
 */
public final class ChallengeDtos {

    private ChallengeDtos() {}

    public record Item(String code, String period, int target, long progress, boolean completed, int xp) {}

    public record Overview(
            List<Item> weekly,
            List<Item> monthly,
            LocalDate weekEnds,      // poslední den týdne (neděle)
            LocalDate monthEnds,     // poslední den měsíce
            int streakWeeks,         // kolik týdnů v řadě byla splněna aspoň jedna týdenní výzva
            long completedTotal,
            List<String> newlyCompleted,
            List<AchievementDto> newlyUnlocked
    ) {}
}
