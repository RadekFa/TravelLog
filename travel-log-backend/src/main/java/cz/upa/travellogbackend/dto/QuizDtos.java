package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.QuizResult;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 kvíz řízený serverem: kolo s otázkami, odpověď na otázku a souhrnná statistika hráče
 */
public final class QuizDtos {

    private QuizDtos() {}

    public record StartRequest(@NotNull QuizResult.Mode mode) {}

    // otázka: typ (flag, capital, country_of_capital), stát, na který se ptá, a ISO kódy čtyř možností
    public record Question(String kind, String isoCode, List<String> options) {}

    public record Round(Long id, int secondsPerQuestion, List<Question> questions) {}

    // answer = ISO kód zvolené možnosti, null = vypršel čas
    public record AnswerRequest(@Min(0) int index, String answer) {}

    // vyhodnocení odpovědi; po poslední otázce i statistika a nově získané úspěchy
    public record AnswerResponse(boolean correct, String correctAnswer, boolean timedOut, int answered, int score, int total,
                                 boolean finished, Stats stats, List<AchievementDto> newlyUnlocked) {}

    public record Stats(long rounds, long perfectRounds, long totalCorrect, int bestPercent) {}
}
