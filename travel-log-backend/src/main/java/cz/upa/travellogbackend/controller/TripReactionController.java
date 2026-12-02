package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.TripReactionsDto;
import cz.upa.travellogbackend.service.TripReactionService;
import jakarta.validation.Valid;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/*
rest api reakcí na cesty: lajky a komentáře
každá odpověď vrací aktuální souhrn reakcí cesty
*/
@RestController
@RequestMapping("/api/trips/{tripId}")
public class TripReactionController {

    private final TripReactionService reactionService;

    public TripReactionController(TripReactionService reactionService) {
        this.reactionService = reactionService;
    }

    // koho jde v komentáři označit (@jméno)
    @GetMapping("/mention-candidates")
    public java.util.List<cz.upa.travellogbackend.service.TripReactionService.MentionCandidate> mentionCandidates(
            @PathVariable Long tripId, @RequestParam(defaultValue = "") String q, Authentication auth) {
        return reactionService.mentionCandidates(auth.getName(), tripId, q);
    }

    @GetMapping("/reactions")
    public TripReactionsDto getReactions(@PathVariable Long tripId, Authentication auth) {
        return reactionService.getReactions(auth.getName(), tripId);
    }

    @PutMapping("/like")
    public TripReactionsDto like(@PathVariable Long tripId, Authentication auth) {
        return reactionService.like(auth.getName(), tripId);
    }

    @DeleteMapping("/like")
    public TripReactionsDto unlike(@PathVariable Long tripId, Authentication auth) {
        return reactionService.unlike(auth.getName(), tripId);
    }

    @PostMapping("/comments")
    public TripReactionsDto comment(@PathVariable Long tripId, @Valid @RequestBody TripReactionsDto.CommentRequest request,
                                    Authentication auth) {
        return reactionService.comment(auth.getName(), tripId, request.text(), request.parentId());
    }

    // lajk komentáře (vlastní komentář lajkovat nejde)
    @PutMapping("/comments/{commentId}/like")
    public TripReactionsDto likeComment(@PathVariable Long tripId, @PathVariable Long commentId, Authentication auth) {
        return reactionService.likeComment(auth.getName(), tripId, commentId);
    }

    @DeleteMapping("/comments/{commentId}/like")
    public TripReactionsDto unlikeComment(@PathVariable Long tripId, @PathVariable Long commentId, Authentication auth) {
        return reactionService.unlikeComment(auth.getName(), tripId, commentId);
    }

    // úprava vlastního komentáře
    @PutMapping("/comments/{commentId}")
    public TripReactionsDto editComment(@PathVariable Long tripId, @PathVariable Long commentId,
                                        @Valid @RequestBody TripReactionsDto.CommentRequest request, Authentication auth) {
        return reactionService.editComment(auth.getName(), tripId, commentId, request.text());
    }

    @DeleteMapping("/comments/{commentId}")
    public TripReactionsDto deleteComment(@PathVariable Long tripId, @PathVariable Long commentId, Authentication auth) {
        return reactionService.deleteComment(auth.getName(), tripId, commentId);
    }
}
