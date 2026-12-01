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
    private final Random random = new SecureRandom();

    public QuizService(QuizResultRepository quizRepository, QuizRoundRepository roundRepository, CountryRepository countryRepository,
                       UserRepository userRepository, AchievementService achievementService) {
        this.quizRepository = quizRepository;
        this.roundRepository = roundRepository;
        this.countryRepository = countryRepository;
        this.userRepository = userRepository;
        this.achievementService = achievementService;
    }

    @Transactional(readOnly = true)
    public QuizDtos.Stats getStats(String email) {
        return stats(findUser(email).getId());
    }

    // nové kolo; případné nedohrané kolo se zahodí
    @Transactional
    public QuizDtos.Round startRound(String email, QuizResult.Mode mode) {
        User user = findUser(email);
        roundRepository.deleteByUser(user.getId());
        List<QuizDtos.Question> questions = buildQuestions(countryRepository.findAll(), mode, QUESTIONS_PER_ROUND, random);
        QuizRound round = roundRepository.save(new QuizRound(user, mode, encode(questions)));
        return new QuizDtos.Round(round.getId(), SECONDS_PER_QUESTION, questions);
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
        List<QuizDtos.Question> questions = decode(round.getQuestions());
        // odpovídá se jen na aktuální otázku, popořadě a každou jednou
        if (request.index() != round.getAnswered() || request.index() >= questions.size()) {
            throw new IllegalArgumentException("Answer must be for the current question");
        }
        QuizDtos.Question question = questions.get(request.index());
        boolean timedOut = Duration.between(round.getQuestionStartedAt(), now)
                .compareTo(Duration.ofSeconds(SECONDS_PER_QUESTION + GRACE_SECONDS)) > 0;
        boolean correct = !timedOut && question.isoCode().equals(request.answer());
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
        return new QuizDtos.AnswerResponse(correct, question.isoCode(), timedOut, round.getAnswered(), round.getCorrect(),
                questions.size(), finished, stats, unlocked);
    }

    // kolo: různé státy, chybné možnosti přednostně ze stejného kontinentu (aby otázka nebyla příliš snadná)
    static List<QuizDtos.Question> buildQuestions(List<Country> countries, QuizResult.Mode mode, int count, Random random) {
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
            return new QuizDtos.Question(kindFor(mode, random), answer.getIsoCode(), options);
        }).toList();
    }

    private static String kindFor(QuizResult.Mode mode, Random random) {
        return switch (mode) {
            case FLAGS -> "flag";
            case CAPITALS -> random.nextBoolean() ? "capital" : "country_of_capital";
            case MIXED -> List.of("flag", "capital", "country_of_capital").get(random.nextInt(3));
        };
    }

    static String encode(List<QuizDtos.Question> questions) {
        return questions.stream().map(q -> q.kind() + "|" + q.isoCode() + "|" + String.join(",", q.options()))
                .collect(Collectors.joining(";"));
    }

    static List<QuizDtos.Question> decode(String text) {
        return Arrays.stream(text.split(";")).map(part -> {
            String[] fields = part.split("\\|");
            return new QuizDtos.Question(fields[0], fields[1], List.of(fields[2].split(",")));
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
