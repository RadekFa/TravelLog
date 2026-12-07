package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.RewardDtos;
import cz.upa.travellogbackend.service.RewardService;
import cz.upa.travellogbackend.service.UserTime;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

// odměny: cestovatelské míle, denní odměna, kolo štěstí, denní úkoly a obchod
// den se počítá v časovém pásmu uživatele z hlavičky X-Time-Zone (viz UserTime)
@RestController
@RequestMapping("/api/rewards")
public class RewardController {

    private final RewardService rewardService;

    public RewardController(RewardService rewardService) {
        this.rewardService = rewardService;
    }

    @GetMapping
    public RewardDtos.Overview overview(@RequestHeader(value = UserTime.HEADER, required = false) String timeZone, Authentication auth) {
        return rewardService.overview(auth.getName(), UserTime.of(timeZone));
    }

    @PostMapping("/checkin")
    public RewardDtos.Overview checkin(@RequestHeader(value = UserTime.HEADER, required = false) String timeZone, Authentication auth) {
        return rewardService.checkin(auth.getName(), UserTime.of(timeZone));
    }

    @PostMapping("/wheel/spin")
    public RewardDtos.SpinResult spin(@RequestHeader(value = UserTime.HEADER, required = false) String timeZone, Authentication auth) {
        return rewardService.spin(auth.getName(), UserTime.of(timeZone));
    }

    @PostMapping("/quests/{code}/claim")
    public RewardDtos.Overview claimQuest(@PathVariable String code, @RequestHeader(value = UserTime.HEADER, required = false) String timeZone,
                                     Authentication auth) {
        return rewardService.claimQuest(auth.getName(), code, UserTime.of(timeZone));
    }

    @PostMapping("/quests/bonus/claim")
    public RewardDtos.Overview claimQuestBonus(@RequestHeader(value = UserTime.HEADER, required = false) String timeZone, Authentication auth) {
        return rewardService.claimQuestBonus(auth.getName(), UserTime.of(timeZone));
    }

    @PostMapping("/shop/{code}/buy")
    public RewardDtos.Overview buy(@PathVariable String code, @RequestHeader(value = UserTime.HEADER, required = false) String timeZone,
                                     Authentication auth) {
        return rewardService.buy(auth.getName(), code, UserTime.of(timeZone));
    }
}
