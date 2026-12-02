package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.FeedItemDto;
import cz.upa.travellogbackend.dto.MyActivityDto;
import cz.upa.travellogbackend.model.FeedScope;
import cz.upa.travellogbackend.dto.FriendRequestCreate;
import cz.upa.travellogbackend.dto.FriendRequestsDto;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.service.FriendshipService;
import cz.upa.travellogbackend.service.ProfileService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import org.springframework.format.annotation.DateTimeFormat;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

// controller pro přátelství mezi cestovateli: žádosti, seznam přátel a přehled jejich aktivity
@RestController
@RequestMapping("/api/friends")
public class FriendController {

    private final FriendshipService friendshipService;
    private final ProfileService profileService;

    public FriendController(FriendshipService friendshipService, ProfileService profileService) {
        this.friendshipService = friendshipService;
        this.profileService = profileService;
    }

    @GetMapping
    public List<PersonDto> getFriends(Authentication auth) {
        return friendshipService.getFriends(auth.getName());
    }

    // nové cesty a úspěchy přátel; scope=ALL přidá i cestovatele, kteří aktivitu sdílí se všemi
    // po stránkách: before = datum posledního načteného příspěvku (bez něj první stránka)
    @GetMapping("/feed")
    public List<FeedItemDto> getFeed(Authentication auth,
                                     @RequestParam(defaultValue = "FRIENDS") FeedScope scope,
                                     @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime before) {
        return profileService.getFeed(auth.getName(), scope, before);
    }

    // moje vlastní aktivita a komu se zobrazuje (po stránkách stejně jako přehled)
    @GetMapping("/feed/mine")
    public MyActivityDto getMyActivity(Authentication auth, @RequestParam(required = false) @DateTimeFormat(iso = DateTimeFormat.ISO.DATE_TIME) LocalDateTime before) {
        return profileService.getMyActivity(auth.getName(), before);
    }

    @GetMapping("/requests")
    public FriendRequestsDto getRequests(Authentication auth) {
        return friendshipService.getRequests(auth.getName());
    }

    // počet žádostí čekajících na odpověď (odznak upozornění v menu)
    @GetMapping("/requests/count")
    public Map<String, Long> countRequests(Authentication auth) {
        return Map.of("incoming", friendshipService.countIncomingRequests(auth.getName()));
    }

    @PostMapping("/requests")
    public PersonDto sendRequest(@Valid @RequestBody FriendRequestCreate request, Authentication auth) {
        return friendshipService.sendRequest(auth.getName(), request.userId());
    }

    @PostMapping("/requests/{id}/accept")
    public PersonDto acceptRequest(@PathVariable Long id, Authentication auth) {
        return friendshipService.acceptRequest(auth.getName(), id);
    }

    // odmítnutí přijaté nebo zrušení odeslané žádosti
    @DeleteMapping("/requests/{id}")
    public ResponseEntity<Void> deleteRequest(@PathVariable Long id, Authentication auth) {
        friendshipService.deleteRequest(auth.getName(), id);
        return ResponseEntity.noContent().build();
    }

    // přestat sledovat (u přátel dál sleduje druhá strana); vrací nový vztah
    @DeleteMapping("/{userId}")
    public PersonDto removeFriend(@PathVariable Long userId, Authentication auth) {
        return friendshipService.removeFriend(auth.getName(), userId);
    }

    // odebrat sledujícího (u přátel dál sleduji já); vrací nový vztah
    @DeleteMapping("/followers/{userId}")
    public PersonDto removeFollower(@PathVariable Long userId, Authentication auth) {
        return friendshipService.removeFollower(auth.getName(), userId);
    }

    // počty sledujících, sledovaných a přátel přihlášeného uživatele
    @GetMapping("/counts")
    public FriendshipService.FollowCounts counts(Authentication auth) {
        return friendshipService.myCounts(auth.getName());
    }
}
