package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.QuizResult;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 kvíz: výsledek kola a souhrnná statistika hráče
 */
public final class QuizDtos {

    private QuizDtos() {}

    public record ResultRequest(@NotNull QuizResult.Mode mode, @Min(0) int score, @Min(5) @Max(20) int total) {
        @AssertTrue(message = "Score cannot exceed the number of questions")
        public boolean isScoreValid() {
            return score <= total;
        }
    }

    public record Stats(long rounds, long perfectRounds, long totalCorrect, int bestPercent) {}

    public record ResultResponse(Stats stats, List<AchievementDto> newlyUnlocked) {}
}
