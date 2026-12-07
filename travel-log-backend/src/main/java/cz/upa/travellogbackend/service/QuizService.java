package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AchievementDto;
import cz.upa.travellogbackend.dto.QuizDtos;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.Country;
import cz.upa.travellogbackend.model.QuizResult;
import cz.upa.travellogbackend.model.QuizRound;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.CountryRepository;
import cz.upa.travellogbackend.repository.QuizResultRepository;
import cz.upa.travellogbackend.repository.QuizRoundRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.security.SecureRandom;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Arrays;
import java.util.Collections;
import java.util.List;
import java.util.Random;
import java.util.stream.Collectors;
import java.util.stream.Stream;

/*
zeměpisný kvíz řízený serverem: kolo otázek vybírá server, odpovědi přijímá po jedné ve správném pořadí,
hlídá časový limit a skóre počítá sám; výsledek uloží po poslední odpovědi
- hráč dostane otázky bez správné odpovědi: u vlajky jen adresu obrázku, u hlavních měst hotové názvy
  (QuizAssets), odpovídá pořadím možnosti; stát, na který se otázka ptala, se dozví až po odpovědi
výsledek se počítá do úspěchů (počet kol, kolo bez chyby, správné odpovědi celkem), týdenních výzev a denních úkolů
*/
@Service
public class QuizService {

    static final int QUESTIONS_PER_ROUND = 10;
    static final int SECONDS_PER_QUESTION = 15;
    // rezerva na síť a krátkou pauzu se zpětnou vazbou mezi otázkami
    static final int GRACE_SECONDS = 5;
    static final Duration ROUND_TTL = Duration.ofMinutes(30);
    private static final int OPTIONS = 4;

    private final QuizResultRepository quizRepository;
    private final QuizRoundRepository roundRepository;
    private final CountryRepository countryRepository;
    private final UserRepository userRepository;
    private final AchievementService achievementService;
    private final QuizAssets assets;
    private final Random random = new SecureRandom();

    // otázka, jak ji zná server: typ, stát, na který se ptá (správná odpověď), a ISO kódy možností v pořadí pro hráče
    public record Asked(String kind, String isoCode, List<String> options) {}

    public QuizService(QuizResultRepository quizRepository, QuizRoundRepository roundRepository, CountryRepository countryRepository,
                       UserRepository userRepository, AchievementService achievementService, QuizAssets assets) {
        this.quizRepository = quizRepository;
        this.roundRepository = roundRepository;
        this.countryRepository = countryRepository;
        this.userRepository = userRepository;
        this.achievementService = achievementService;
        this.assets = assets;
    }

    @Transactional(readOnly = true)
    public QuizDtos.Stats getStats(String email) {
        return stats(findUser(email).getId());
    }

    // nové kolo; případné nedohrané kolo se zahodí
    @Transactional
    public QuizDtos.Round startRound(String email, QuizResult.Mode mode, String language) {
        User user = findUser(email);
        roundRepository.deleteByUser(user.getId());
        List<Asked> questions = buildQuestions(countryRepository.findAll(), mode, QUESTIONS_PER_ROUND, random);
        QuizRound round = roundRepository.save(new QuizRound(user, mode, encode(questions)));
        return new QuizDtos.Round(round.getId(), SECONDS_PER_QUESTION,
                questions.stream().map(q -> forPlayer(q, language)).toList());
    }

    // otázka pro hráče bez správné odpovědi (viz QuizDtos.Question)
    QuizDtos.Question forPlayer(Asked question, String language) {
        return switch (question.kind()) {
            case "capital" -> new QuizDtos.Question(question.kind(), question.isoCode(), question.options().stream()
                    .map(iso -> new QuizDtos.Option(null, assets.capital(language, iso))).toList());
            case "country_of_capital" -> new QuizDtos.Question(question.kind(), assets.capital(language, question.isoCode()),
                    countryOptions(question));
            default -> new QuizDtos.Question(question.kind(), null, countryOptions(question));
        };
    }

    private static List<QuizDtos.Option> countryOptions(Asked question) {
        return question.options().stream().map(iso -> new QuizDtos.Option(iso, null)).toList();
    }

    // vlajka k otázce kola (jen pro jeho hráče a jen u otázek na vlajku)
    @Transactional(readOnly = true)
    public byte[] flag(String email, Long roundId, int index) {
        User user = findUser(email);
        QuizRound round = roundRepository.findByIdAndUserId(roundId, user.getId())
                .orElseThrow(() -> new NotFoundException("Quiz round not found"));
        List<Asked> questions = decode(round.getQuestions());
        if (index < 0 || index >= questions.size() || !questions.get(index).kind().equals("flag")) {
            throw new NotFoundException("Flag question not found");
        }
        return assets.flag(questions.get(index).isoCode());
    }

    @Transactional
    public QuizDtos.AnswerResponse answer(String email, Long roundId, QuizDtos.AnswerRequest request) {
        User user = findUser(email);
        QuizRound round = roundRepository.findByIdAndUserId(roundId, user.getId())
                .orElseThrow(() -> new NotFoundException("Quiz round not found"));
        LocalDateTime now = LocalDateTime.now();
        if (Duration.between(round.getCreatedAt(), now).compareTo(ROUND_TTL) > 0) {
            roundRepository.delete(round);
            throw new IllegalArgumentException("Quiz round has expired");
        }
        List<Asked> questions = decode(round.getQuestions());
        // odpovídá se jen na aktuální otázku, popořadě a každou jednou
        if (request.index() != round.getAnswered() || request.index() >= questions.size()) {
            throw new IllegalArgumentException("Answer must be for the current question");
        }
        Asked question = questions.get(request.index());
        boolean timedOut = Duration.between(round.getQuestionStartedAt(), now)
                .compareTo(Duration.ofSeconds(SECONDS_PER_QUESTION + GRACE_SECONDS)) > 0;
        int correctOption = question.options().indexOf(question.isoCode());
        boolean correct = !timedOut && request.option() != null && request.option() == correctOption;
        round.recordAnswer(correct, now);

        boolean finished = round.getAnswered() == questions.size();
        QuizDtos.Stats stats = null;
        List<AchievementDto> unlocked = List.of();
        if (finished) {
            quizRepository.save(new QuizResult(user, round.getMode(), round.getCorrect(), questions.size()));
            roundRepository.delete(round);
            quizRepository.flush();
            unlocked = achievementService.syncAchievements(user);
            stats = stats(user.getId());
        }
        return new QuizDtos.AnswerResponse(correct, correctOption, question.isoCode(), timedOut, round.getAnswered(), round.getCorrect(),
                questions.size(), finished, stats, unlocked);
    }

    // kolo: různé státy, chybné možnosti přednostně ze stejného kontinentu (aby otázka nebyla příliš snadná)
    static List<Asked> buildQuestions(List<Country> countries, QuizResult.Mode mode, int count, Random random) {
        List<Country> pool = new ArrayList<>(countries);
        Collections.shuffle(pool, random);
        return pool.subList(0, Math.min(count, pool.size())).stream().map(answer -> {
            List<Country> sameContinent = countries.stream()
                    .filter(c -> c.getContinent() == answer.getContinent() && !c.getIsoCode().equals(answer.getIsoCode()))
                    .collect(Collectors.toCollection(ArrayList::new));
            List<Country> others = countries.stream().filter(c -> c.getContinent() != answer.getContinent())
                    .collect(Collectors.toCollection(ArrayList::new));
            Collections.shuffle(sameContinent, random);
            Collections.shuffle(others, random);
            List<String> options = new ArrayList<>(Stream.concat(sameContinent.stream(), others.stream())
                    .limit(OPTIONS - 1).map(Country::getIsoCode).toList());
            options.add(answer.getIsoCode());
            Collections.shuffle(options, random);
            return new Asked(kindFor(mode, random), answer.getIsoCode(), options);
        }).toList();
    }

    private static String kindFor(QuizResult.Mode mode, Random random) {
        return switch (mode) {
            case FLAGS -> "flag";
            case CAPITALS -> random.nextBoolean() ? "capital" : "country_of_capital";
            case MIXED -> List.of("flag", "capital", "country_of_capital").get(random.nextInt(3));
        };
    }

    static String encode(List<Asked> questions) {
        return questions.stream().map(q -> q.kind() + "|" + q.isoCode() + "|" + String.join(",", q.options()))
                .collect(Collectors.joining(";"));
    }

    // uložené otázky kola (používá je i test modelových scénářů, aby znal správné odpovědi)
    public static List<Asked> decode(String text) {
        return Arrays.stream(text.split(";")).map(part -> {
            String[] fields = part.split("\\|");
            return new Asked(fields[0], fields[1], List.of(fields[2].split(",")));
        }).toList();
    }

    private QuizDtos.Stats stats(Long userId) {
        return new QuizDtos.Stats(quizRepository.countByUserId(userId), quizRepository.countPerfect(userId),
                quizRepository.sumCorrect(userId), quizRepository.bestPercent(userId));
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
