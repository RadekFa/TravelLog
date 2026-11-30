package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.ChallengeDtos;
import cz.upa.travellogbackend.dto.QuizDtos;
import cz.upa.travellogbackend.service.ChallengeService;
import cz.upa.travellogbackend.service.QuizService;
import jakarta.validation.Valid;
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

    @PostMapping("/quiz/results")
    public QuizDtos.ResultResponse saveQuizResult(@Valid @RequestBody QuizDtos.ResultRequest request, Authentication auth) {
        return quizService.saveResult(auth.getName(), request);
    }

    // přehled výzev; zároveň uloží nově splněné výzvy (vrací je v newlyCompleted)
    @GetMapping("/challenges")
    public ChallengeDtos.Overview challenges(Authentication auth) {
        return challengeService.getOverview(auth.getName());
    }
}
