package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.RecapDto;
import cz.upa.travellogbackend.service.RecapService;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/*
rest api pro Rok v cestování: vlastní shrnutí roku, sdílené shrnutí jiného cestovatele a sdílení do Aktivity
*/
@RestController
@RequestMapping("/api/recap")
public class RecapController {

    private final RecapService recapService;

    public RecapController(RecapService recapService) {
        this.recapService = recapService;
    }

    public record ShareRequest(String note) {}

    @GetMapping("/{year}")
    public RecapDto mine(@PathVariable int year, Authentication auth) {
        return recapService.getMine(auth.getName(), year);
    }

    @GetMapping("/users/{userId}/{year}")
    public RecapDto ofUser(@PathVariable Long userId, @PathVariable int year, Authentication auth) {
        return recapService.getOf(auth.getName(), userId, year);
    }

    @PutMapping("/{year}/share")
    public RecapDto share(@PathVariable int year, @RequestBody(required = false) ShareRequest request, Authentication auth) {
        return recapService.share(auth.getName(), year, request == null ? null : request.note());
    }

    @DeleteMapping("/{year}/share")
    public RecapDto unshare(@PathVariable int year, Authentication auth) {
        return recapService.unshare(auth.getName(), year);
    }
}
