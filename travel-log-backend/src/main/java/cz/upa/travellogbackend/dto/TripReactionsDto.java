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
    // parentId: komentář nejvyšší úrovně, pod který odpověď patří (null = sám je nejvyšší úrovně);
    // replyTo a replyToId: komu odpověď míří (jméno pro „@jméno“, id pro odkaz na profil); likes a likedByMe: lajky komentáře
    // mentions: kdo je v textu označený (@jméno), pro odkaz na profil
    public record Comment(Long id, PersonDto author, String text, LocalDateTime createdAt, boolean canDelete,
                          boolean canEdit, boolean edited, Long parentId, String replyTo, Long replyToId,
                          long likes, boolean likedByMe, List<MentionDto> mentions) {}

    // parentId je volitelný: odpověď na komentář (při úpravě se ignoruje)
    public record CommentRequest(@NotBlank @Size(max = 500, message = "Comment must be at most 500 characters") String text,
                                 Long parentId) {}
}
