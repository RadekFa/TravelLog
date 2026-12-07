package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.QuizDtos;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.Continent;
import cz.upa.travellogbackend.model.Country;
import cz.upa.travellogbackend.model.QuizResult;
import org.junit.jupiter.api.Test;

import java.nio.charset.StandardCharsets;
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
        List<QuizService.Asked> questions = QuizService.buildQuestions(world(), QuizResult.Mode.MIXED, 10, new Random(7));
        assertEquals(10, questions.size());
        Set<String> subjects = new HashSet<>();
        for (QuizService.Asked q : questions) {
            assertTrue(subjects.add(q.isoCode()), "each country is asked once per round");
            assertEquals(4, q.options().size());
            assertEquals(4, new HashSet<>(q.options()).size());
            assertTrue(q.options().contains(q.isoCode()));
            assertTrue(Set.of("flag", "capital", "country_of_capital").contains(q.kind()));
        }
    }

    @Test
    void buildQuestions_WrongOptionsPreferSameContinent() {
        List<QuizService.Asked> questions = QuizService.buildQuestions(world(), QuizResult.Mode.FLAGS, 14, new Random(3));
        Set<String> europe = Set.of("cz", "sk", "pl", "de", "at", "fr", "it", "es");
        for (QuizService.Asked q : questions) {
            assertEquals("flag", q.kind());
            if (europe.contains(q.isoCode())) assertTrue(europe.containsAll(q.options()), "enough European options exist");
        }
    }

    @Test
    void buildQuestions_CapitalsModeAsksOnlyAboutCapitals() {
        for (QuizService.Asked q : QuizService.buildQuestions(world(), QuizResult.Mode.CAPITALS, 10, new Random(1))) {
            assertTrue(Set.of("capital", "country_of_capital").contains(q.kind()));
        }
    }

    @Test
    void encodeDecode_RoundTripFitsColumn() {
        List<QuizService.Asked> questions = QuizService.buildQuestions(world(), QuizResult.Mode.MIXED, 10, new Random(11));
        String encoded = QuizService.encode(questions);
        assertTrue(encoded.length() <= 600);
        assertEquals(questions, QuizService.decode(encoded));
    }

    @Test
    void forPlayer_QuestionDoesNotRevealAnswer() {
        QuizService service = new QuizService(null, null, null, null, null, new QuizAssets());
        for (QuizService.Asked q : QuizService.buildQuestions(world(), QuizResult.Mode.MIXED, 14, new Random(5))) {
            QuizDtos.Question shown = service.forPlayer(q, "cs");
            assertEquals(q.kind(), shown.kind());
            assertEquals(4, shown.options().size());
            switch (q.kind()) {
                case "flag" -> {
                    // stát pozná jen ten, kdo pozná vlajku; obrázek vydá server podle kola a pořadí otázky
                    assertNull(shown.prompt());
                    assertEquals(q.options(), shown.options().stream().map(QuizDtos.Option::isoCode).toList());
                }
                case "capital" -> {
                    // ptá se na stát, možnosti jsou jen názvy měst bez kódů
                    assertEquals(q.isoCode(), shown.prompt());
                    shown.options().forEach(o -> assertNull(o.isoCode()));
                    assertTrue(shown.options().stream().anyMatch(o -> o.label().equals(new QuizAssets().capital("cs", q.isoCode()))));
                }
                default -> {
                    // ptá se názvem města, kód státu v otázce není
                    assertEquals(new QuizAssets().capital("cs", q.isoCode()), shown.prompt());
                    assertNotEquals(q.isoCode(), shown.prompt());
                    assertEquals(q.options(), shown.options().stream().map(QuizDtos.Option::isoCode).toList());
                }
            }
        }
    }

    @Test
    void assets_CapitalsInLanguageAndFlagsWithoutNames() {
        QuizAssets assets = new QuizAssets();
        assertEquals("Praha", assets.capital("cs", "cz"));
        assertEquals("Prague", assets.capital("xx", "cz"), "neznámý jazyk = angličtina");

        String nepal = new String(assets.flag("np"), StandardCharsets.UTF_8);
        assertTrue(nepal.contains("<svg"));
        assertFalse(nepal.contains("Nepal"));
        assertFalse(nepal.contains("<title") || nepal.contains("<desc"));
        assertThrows(NotFoundException.class, () -> assets.flag("../application"));

        assertEquals("<svg><rect/><g/></svg>", QuizAssets.withoutText(
                "<svg><!-- Flag of X --><title>Flag of X</title><rect/><desc id=\"d\">X</desc><metadata/><g/></svg>"));
    }
}
