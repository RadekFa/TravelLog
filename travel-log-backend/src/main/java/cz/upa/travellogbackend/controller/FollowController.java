package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.service.FollowService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Map;

/*
sledování jako na Instagramu: sledovat / přestat sledovat, schválit nebo odmítnout žádost, odebrat sledujícího
každá akce vrací nový vztah k danému cestovateli
*/
@RestController
@RequestMapping("/api/follows")
public class FollowController {

    private final FollowService followService;

    public FollowController(FollowService followService) {
        this.followService = followService;
    }

    @PostMapping("/{userId}")
    public PersonDto follow(@PathVariable Long userId, Authentication auth) {
        return followService.follow(auth.getName(), userId);
    }

    // přestat sledovat nebo zrušit žádost
    @DeleteMapping("/{userId}")
    public PersonDto unfollow(@PathVariable Long userId, Authentication auth) {
        return followService.unfollow(auth.getName(), userId);
    }

    @PostMapping("/requests/{userId}/approve")
    public PersonDto approve(@PathVariable Long userId, Authentication auth) {
        return followService.approve(auth.getName(), userId);
    }

    // odebrat sledujícího nebo odmítnout jeho žádost
    @DeleteMapping("/followers/{userId}")
    public PersonDto removeFollower(@PathVariable Long userId, Authentication auth) {
        return followService.removeFollower(auth.getName(), userId);
    }

    @GetMapping("/requests")
    public FollowService.Requests requests(Authentication auth) {
        return followService.getRequests(auth.getName());
    }

    // počet žádostí čekajících na schválení (odznak v menu)
    @GetMapping("/requests/count")
    public Map<String, Long> countRequests(Authentication auth) {
        return Map.of("incoming", followService.countIncomingRequests(auth.getName()));
    }

    @GetMapping("/followers")
    public List<PersonDto> followers(Authentication auth) {
        return followService.getFollowers(auth.getName());
    }

    @GetMapping("/following")
    public List<PersonDto> following(Authentication auth) {
        return followService.getFollowing(auth.getName());
    }

    @GetMapping("/counts")
    public FollowService.FollowCounts counts(Authentication auth) {
        return followService.myCounts(auth.getName());
    }
}
