package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.FeedItemDto;
import cz.upa.travellogbackend.dto.MyActivityDto;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.model.FeedScope;
import cz.upa.travellogbackend.service.FollowService;
import cz.upa.travellogbackend.service.ProfileService;
import org.springframework.format.annotation.DateTimeFormat;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.List;

/*
přátelé (vzájemné sledování) a přehled Aktivita; samotné sledování je v FollowController
*/
@RestController
@RequestMapping("/api/friends")
public class FriendController {

    private final FollowService followService;
    private final ProfileService profileService;

    public FriendController(FollowService followService, ProfileService profileService) {
        this.followService = followService;
        this.profileService = profileService;
    }

    // přátelé = lidé, se kterými se sledujeme navzájem
    @GetMapping
    public List<PersonDto> getFriends(Authentication auth) {
        return followService.getFriends(auth.getName());
    }

    // nové cesty a úspěchy lidí, které sleduji; scope=ALL přidá i cestovatele, kteří aktivitu sdílí se všemi
    // po stránkách: before = datum posledního načteného příspěvku (bez něj první stránka)
    @GetMapping("/feed")
    public List<FeedItemDto> getFeed(Authentication auth,
                                     @RequestParam(defaultValue = "FOLLOWING") FeedScope scope,
                                     @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime before) {
        return profileService.getFeed(auth.getName(), scope, before);
    }

    // moje vlastní aktivita a komu se zobrazuje (po stránkách stejně jako přehled)
    @GetMapping("/feed/mine")
    public MyActivityDto getMyActivity(Authentication auth, @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime before) {
        return profileService.getMyActivity(auth.getName(), before);
    }
}
