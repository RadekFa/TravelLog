package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.dto.ProfileDto;
import cz.upa.travellogbackend.service.ProfileService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// controller pro profily ostatních cestovatelů a jejich vyhledávání
// (oddělený od /api/users, které je vyhrazené administraci)
@RestController
@RequestMapping("/api/profiles")
public class ProfileController {

    private final ProfileService profileService;

    public ProfileController(ProfileService profileService) {
        this.profileService = profileService;
    }

    @GetMapping("/search")
    public List<PersonDto> search(@RequestParam("q") String query, Authentication auth) {
        return profileService.search(auth.getName(), query);
    }

    // detail cesty jiného cestovatele (jen pro čtení)
    @GetMapping("/trips/{tripId}")
    public ProfileDto.TripView getTrip(@PathVariable Long tripId, Authentication auth) {
        return profileService.getTrip(auth.getName(), tripId);
    }

    // autor cesty, kterou přihlášený nesmí vidět (pro výzvu ke sledování)
    @GetMapping("/trips/{tripId}/owner")
    public PersonDto getTripOwner(@PathVariable Long tripId, Authentication auth) {
        return profileService.getTripOwner(auth.getName(), tripId);
    }

    @GetMapping("/{userId}")
    public ProfileDto getProfile(@PathVariable Long userId, Authentication auth) {
        return profileService.getProfile(auth.getName(), userId);
    }
}
