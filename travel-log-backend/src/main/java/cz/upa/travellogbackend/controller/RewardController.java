package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.RewardDtos;
import cz.upa.travellogbackend.service.RewardService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

// odměny: cestovatelské míle, denní odměna, kolo štěstí, denní úkoly a obchod
@RestController
@RequestMapping("/api/rewards")
public class RewardController {

    private final RewardService rewardService;

    public RewardController(RewardService rewardService) {
        this.rewardService = rewardService;
    }

    @GetMapping
    public RewardDtos.Overview overview(Authentication auth) {
        return rewardService.overview(auth.getName());
    }

    @PostMapping("/checkin")
    public RewardDtos.Overview checkin(Authentication auth) {
        return rewardService.checkin(auth.getName());
    }

    @PostMapping("/wheel/spin")
    public RewardDtos.SpinResult spin(Authentication auth) {
        return rewardService.spin(auth.getName());
    }

    @PostMapping("/quests/{code}/claim")
    public RewardDtos.Overview claimQuest(@PathVariable String code, Authentication auth) {
        return rewardService.claimQuest(auth.getName(), code);
    }

    @PostMapping("/quests/bonus/claim")
    public RewardDtos.Overview claimQuestBonus(Authentication auth) {
        return rewardService.claimQuestBonus(auth.getName());
    }

    @PostMapping("/shop/{code}/buy")
    public RewardDtos.Overview buy(@PathVariable String code, Authentication auth) {
        return rewardService.buy(auth.getName(), code);
    }
}
