package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.QuizResult;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotNull;

import java.util.List;

/**
 kvíz řízený serverem: kolo s otázkami, odpověď na otázku a souhrnná statistika hráče
 otázka, kterou dostane hráč, neobsahuje správnou odpověď – tu zná jen server
 */
public final class QuizDtos {

    private QuizDtos() {}

    // lang = jazyk aplikace (cs, en, es, de) pro názvy hlavních měst v otázkách
    public record StartRequest(@NotNull QuizResult.Mode mode, String lang) {}

    /*
    otázka pro hráče podle typu:
    - flag: prompt chybí (vlajku vydá server na adrese kola a pořadí otázky), možnosti = státy (isoCode)
    - capital: prompt = ISO kód státu, na jehož hlavní město se ptá; možnosti = názvy měst (label)
    - country_of_capital: prompt = název hlavního města; možnosti = státy (isoCode)
    */
    public record Question(String kind, String prompt, List<Option> options) {}

    // možnost: stát (isoCode, název přeloží aplikace) nebo hotový text (label)
    public record Option(String isoCode, String label) {}

    public record Round(Long id, int secondsPerQuestion, List<Question> questions) {}

    // option = pořadí zvolené možnosti (0–3), null = vypršel čas
    public record AnswerRequest(@Min(0) int index, @Min(0) @Max(3) Integer option) {}

    // vyhodnocení odpovědi: pořadí správné možnosti a stát, na který se otázka ptala (pro přehled chyb);
    // po poslední otázce i statistika a nově získané úspěchy
    public record AnswerResponse(boolean correct, int correctOption, String answer, boolean timedOut, int answered, int score,
                                 int total, boolean finished, Stats stats, List<AchievementDto> newlyUnlocked) {}

    public record Stats(long rounds, long perfectRounds, long totalCorrect, int bestPercent) {}
}
