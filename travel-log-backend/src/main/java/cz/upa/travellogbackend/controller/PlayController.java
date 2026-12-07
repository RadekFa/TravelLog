package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.ChallengeDtos;
import cz.upa.travellogbackend.dto.QuizDtos;
import cz.upa.travellogbackend.service.ChallengeService;
import cz.upa.travellogbackend.service.QuizService;
import cz.upa.travellogbackend.service.UserTime;
import jakarta.validation.Valid;
import org.springframework.http.CacheControl;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/*
rest api hravých funkcí: zeměpisný kvíz a týdenní/měsíční výzvy
*/
@RestController
@RequestMapping("/api")
public class PlayController {

    private final QuizService quizService;
    private final ChallengeService challengeService;

    public PlayController(QuizService quizService, ChallengeService challengeService) {
        this.quizService = quizService;
        this.challengeService = challengeService;
    }

    @GetMapping("/quiz/stats")
    public QuizDtos.Stats quizStats(Authentication auth) {
        return quizService.getStats(auth.getName());
    }

    // nové kolo kvízu: otázky vybere server
    @PostMapping("/quiz/rounds")
    public QuizDtos.Round startQuizRound(@Valid @RequestBody QuizDtos.StartRequest request, Authentication auth) {
        return quizService.startRound(auth.getName(), request.mode(), request.lang());
    }

    // vlajka k otázce kola (adresa neprozradí stát; obrázek je bez textových metadat)
    @GetMapping(value = "/quiz/rounds/{id}/flags/{index}", produces = "image/svg+xml")
    public ResponseEntity<byte[]> quizFlag(@PathVariable Long id, @PathVariable int index, Authentication auth) {
        return ResponseEntity.ok().cacheControl(CacheControl.noStore()).body(quizService.flag(auth.getName(), id, index));
    }

    // odpověď na aktuální otázku kola; server ji vyhodnotí a po poslední otázce uloží výsledek
    @PostMapping("/quiz/rounds/{id}/answers")
    public QuizDtos.AnswerResponse answerQuiz(@PathVariable Long id, @Valid @RequestBody QuizDtos.AnswerRequest request,
                                              Authentication auth) {
        return quizService.answer(auth.getName(), id, request);
    }

    // přehled výzev; zároveň uloží nově splněné výzvy (vrací je v newlyCompleted)
    @GetMapping("/challenges")
    public ChallengeDtos.Overview challenges(@RequestHeader(value = UserTime.HEADER, required = false) String timeZone,
                                             Authentication auth) {
        return challengeService.getOverview(auth.getName(), UserTime.of(timeZone));
    }
}
