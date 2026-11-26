package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AchievementDto;
import cz.upa.travellogbackend.model.*;
import cz.upa.travellogbackend.repository.*;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/*
servisní vrstva pro výpočet a správu cestovatelských úspěchů
pokrok k jednotlivým úspěchům se počítá z aktuální historie návštěv uživatele
tabulka user_achievements uchovává okamžik získání a synchronizuje se po každé změně cest
podporuje celkový počet zemí, počet zemí na vybraných kontinentech a počet navštívených kontinentů
*/
@Service
public class AchievementService {

    private final AchievementRepository achievementRepository;
    private final UserVisitedCountryRepository visitedCountryRepository;
    private final UserAchievementRepository userAchievementRepository;

    public AchievementService(AchievementRepository achievementRepository,
                              UserVisitedCountryRepository visitedCountryRepository,
                              UserAchievementRepository userAchievementRepository) {
        this.achievementRepository = achievementRepository;
        this.visitedCountryRepository = visitedCountryRepository;
        this.userAchievementRepository = userAchievementRepository;
    }

    // vrací všechny úspěchy s aktuálním pokrokem a datem získání
    public List<AchievementDto> getAchievementsForUser(Long userId) {
        Set<Country> visited = getVisitedCountries(userId);
        Map<String, LocalDateTime> earned = userAchievementRepository.findByUserId(userId).stream()
                .collect(Collectors.toMap(ua -> ua.getAchievement().getCode(), UserAchievement::getEarnedAt));

        return achievementRepository.findAll().stream()
                .map(a -> toDto(a, calculateProgress(a, visited), earned.get(a.getCode())))
                .collect(Collectors.toList());
    }

    // srovná uložené úspěchy se stavem cest a vrátí ty, které uživatel právě získal
    @Transactional
    public List<AchievementDto> syncAchievements(User user) {
        Set<Country> visited = getVisitedCountries(user.getId());
        Map<String, UserAchievement> stored = userAchievementRepository.findByUserId(user.getId()).stream()
                .collect(Collectors.toMap(ua -> ua.getAchievement().getCode(), Function.identity()));

        List<AchievementDto> newlyUnlocked = new ArrayList<>();
        for (Achievement achievement : achievementRepository.findAll()) {
            int progress = calculateProgress(achievement, visited);
            boolean fulfilled = progress >= achievement.getRequirementValue();
            UserAchievement existing = stored.get(achievement.getCode());

            if (fulfilled && existing == null) {
                UserAchievement saved = userAchievementRepository.save(new UserAchievement(user, achievement));
                newlyUnlocked.add(toDto(achievement, progress, saved.getEarnedAt()));
            } else if (!fulfilled && existing != null) {
                // uživatel podmínku přestal splňovat (smazal nebo upravil cestu)
                userAchievementRepository.delete(existing);
            }
        }
        return newlyUnlocked;
    }

    private Set<Country> getVisitedCountries(Long userId) {
        return visitedCountryRepository.findByUserId(userId).stream()
                .map(UserVisitedCountry::getCountry)
                .collect(Collectors.toSet());
    }

    private int calculateProgress(Achievement achievement, Set<Country> visited) {
        return switch (achievement.getType()) {
            case TOTAL_COUNTRIES -> visited.size();
            case CONTINENT_COUNTRIES -> {
                Set<Continent> targets = achievement.getTargetContinentSet();
                yield (int) visited.stream().filter(c -> targets.contains(c.getContinent())).count();
            }
            case CONTINENTS_VISITED -> (int) visited.stream().map(Country::getContinent).distinct().count();
        };
    }

    private AchievementDto toDto(Achievement achievement, int progress, LocalDateTime earnedAt) {
        return new AchievementDto(
                achievement.getCode(),
                achievement.getType().name(),
                progress >= achievement.getRequirementValue(),
                achievement.getRequirementValue(),
                progress,
                earnedAt
        );
    }
}
