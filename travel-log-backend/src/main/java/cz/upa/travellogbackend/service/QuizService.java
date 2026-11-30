package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AchievementDto;
import cz.upa.travellogbackend.dto.QuizDtos;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.QuizResult;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.QuizResultRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/*
zeměpisný kvíz: otázky skládá frontend z číselníku států, server ukládá výsledky kol
výsledek se počítá do úspěchů (počet kol, kolo bez chyby, správné odpovědi celkem) a týdenních výzev
*/
@Service
public class QuizService {

    private final QuizResultRepository quizRepository;
    private final UserRepository userRepository;
    private final AchievementService achievementService;

    public QuizService(QuizResultRepository quizRepository, UserRepository userRepository, AchievementService achievementService) {
        this.quizRepository = quizRepository;
        this.userRepository = userRepository;
        this.achievementService = achievementService;
    }

    @Transactional(readOnly = true)
    public QuizDtos.Stats getStats(String email) {
        return stats(findUser(email).getId());
    }

    @Transactional
    public QuizDtos.ResultResponse saveResult(String email, QuizDtos.ResultRequest request) {
        User user = findUser(email);
        quizRepository.save(new QuizResult(user, request.mode(), request.score(), request.total()));
        quizRepository.flush();
        List<AchievementDto> unlocked = achievementService.syncAchievements(user);
        return new QuizDtos.ResultResponse(stats(user.getId()), unlocked);
    }

    private QuizDtos.Stats stats(Long userId) {
        return new QuizDtos.Stats(quizRepository.countByUserId(userId), quizRepository.countPerfect(userId),
                quizRepository.sumCorrect(userId), quizRepository.bestPercent(userId));
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
