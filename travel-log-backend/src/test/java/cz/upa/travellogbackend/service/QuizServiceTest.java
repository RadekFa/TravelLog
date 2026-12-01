package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.QuizDtos;
import cz.upa.travellogbackend.model.Continent;
import cz.upa.travellogbackend.model.Country;
import cz.upa.travellogbackend.model.QuizResult;
import org.junit.jupiter.api.Test;

import java.util.ArrayList;
import java.util.HashSet;
import java.util.List;
import java.util.Random;
import java.util.Set;

import static org.junit.jupiter.api.Assertions.*;

class QuizServiceTest {

    private static Country country(String iso, Continent continent) {
        Country c = new Country();
        c.setIsoCode(iso);
        c.setContinent(continent);
        return c;
    }

    private static List<Country> world() {
        List<Country> list = new ArrayList<>();
        for (String iso : List.of("cz", "sk", "pl", "de", "at", "fr", "it", "es")) list.add(country(iso, Continent.EU));
        for (String iso : List.of("jp", "cn", "in", "th")) list.add(country(iso, Continent.AS));
        list.add(country("br", Continent.SA));
        list.add(country("ke", Continent.AF));
        return list;
    }

    @Test
    void buildQuestions_DistinctCountriesWithFourDistinctOptionsIncludingAnswer() {
        List<QuizDtos.Question> questions = QuizService.buildQuestions(world(), QuizResult.Mode.MIXED, 10, new Random(7));
        assertEquals(10, questions.size());
        Set<String> subjects = new HashSet<>();
        for (QuizDtos.Question q : questions) {
            assertTrue(subjects.add(q.isoCode()), "each country is asked once per round");
            assertEquals(4, q.options().size());
            assertEquals(4, new HashSet<>(q.options()).size());
            assertTrue(q.options().contains(q.isoCode()));
            assertTrue(Set.of("flag", "capital", "country_of_capital").contains(q.kind()));
        }
    }

    @Test
    void buildQuestions_WrongOptionsPreferSameContinent() {
        List<QuizDtos.Question> questions = QuizService.buildQuestions(world(), QuizResult.Mode.FLAGS, 14, new Random(3));
        Set<String> europe = Set.of("cz", "sk", "pl", "de", "at", "fr", "it", "es");
        for (QuizDtos.Question q : questions) {
            assertEquals("flag", q.kind());
            if (europe.contains(q.isoCode())) assertTrue(europe.containsAll(q.options()), "enough European options exist");
        }
    }

    @Test
    void buildQuestions_CapitalsModeAsksOnlyAboutCapitals() {
        for (QuizDtos.Question q : QuizService.buildQuestions(world(), QuizResult.Mode.CAPITALS, 10, new Random(1))) {
            assertTrue(Set.of("capital", "country_of_capital").contains(q.kind()));
        }
    }

    @Test
    void encodeDecode_RoundTripFitsColumn() {
        List<QuizDtos.Question> questions = QuizService.buildQuestions(world(), QuizResult.Mode.MIXED, 10, new Random(11));
        String encoded = QuizService.encode(questions);
        assertTrue(encoded.length() <= 600);
        assertEquals(questions, QuizService.decode(encoded));
    }
}
