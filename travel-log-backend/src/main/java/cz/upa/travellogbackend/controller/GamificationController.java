package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.GamificationDtos;
import cz.upa.travellogbackend.service.GamificationService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

import java.util.List;

/*
rest api gamifikace: úroveň přihlášeného uživatele a žebříček přátel
*/
@RestController
@RequestMapping("/api/gamification")
public class GamificationController {

    private final GamificationService gamificationService;

    public GamificationController(GamificationService gamificationService) {
        this.gamificationService = gamificationService;
    }

    @GetMapping("/level")
    public GamificationDtos.Level getLevel(Authentication auth) {
        return gamificationService.getLevel(auth.getName());
    }

    @GetMapping("/leaderboard")
    public List<GamificationDtos.LeaderboardEntry> getLeaderboard(Authentication auth) {
        return gamificationService.getLeaderboard(auth.getName());
    }
}
