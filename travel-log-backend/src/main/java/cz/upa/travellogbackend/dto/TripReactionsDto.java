package cz.upa.travellogbackend.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;

/**
 reakce na cestu: počet lajků, zda lajkoval přihlášený uživatel, kdo lajkoval (nejnovější) a komentáře
 newlyUnlocked jsou úspěchy, které přihlášený uživatel získal poslední akcí
 */
public record TripReactionsDto(
        long likes,
        boolean likedByMe,
        boolean mine,
        List<PersonDto> likers,
        List<Comment> comments,
        List<AchievementDto> newlyUnlocked
) {
    // canDelete: autor komentáře, vlastník cesty nebo administrátor; canEdit: jen autor; edited: komentář byl upravený
    public record Comment(Long id, PersonDto author, String text, LocalDateTime createdAt, boolean canDelete,
                          boolean canEdit, boolean edited) {}

    public record CommentRequest(@NotBlank @Size(max = 500, message = "Comment must be at most 500 characters") String text) {}
}
