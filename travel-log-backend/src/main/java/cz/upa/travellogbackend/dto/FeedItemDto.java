package cz.upa.travellogbackend.dto;

import java.time.LocalDateTime;
import java.util.List;

/**
 položka přehledu aktivity: nová cesta přítele (TRIP), získaný úspěch (ACHIEVEMENT),
 nebo reakce jiného uživatele na cestu přihlášeného uživatele (LIKE, COMMENT)
 podle typu je vyplněná cesta (tripId, countryCode), kód úspěchu, nebo text komentáře
 u cest přátel nese počty reakcí a zda je přihlášený uživatel už lajkoval,
 samotnou cestu (fotky, poznámka, deník), první lajkující a poslední komentáře pro náhled příspěvku
 */
public record FeedItemDto(
        Type type,
        PersonDto user,
        LocalDateTime date,
        Long tripId,
        String countryCode,
        String achievementCode,
        long likes,
        long comments,
        boolean likedByMe,
        String commentText,
        VisitDto trip,
        List<PersonDto> likers,
        List<CommentPreview> latestComments
) {
    // komentář v náhledu příspěvku (celé vlákno se načítá zvlášť)
    // komentář nejvyšší úrovně v náhledu: upravený (edited), smí ho upravit (canEdit = autor) nebo smazat (autor, administrátor),
    // jeho lajky a počet odpovědí
    public record CommentPreview(Long id, PersonDto author, String text, LocalDateTime createdAt,
                                 boolean edited, boolean canEdit, boolean canDelete,
                                 long likes, boolean likedByMe, long replies) {}

    public enum Type { TRIP, ACHIEVEMENT, LIKE, COMMENT }

    public static FeedItemDto trip(PersonDto user, LocalDateTime date, VisitDto trip, long likes, long comments,
                                   boolean likedByMe, List<PersonDto> likers, List<CommentPreview> latestComments) {
        return new FeedItemDto(Type.TRIP, user, date, trip.id(), trip.country().getIsoCode(), null, likes, comments, likedByMe,
                null, trip, likers, latestComments);
    }

    public static FeedItemDto achievement(PersonDto user, LocalDateTime date, String code) {
        return new FeedItemDto(Type.ACHIEVEMENT, user, date, null, null, code, 0, 0, false, null, null, List.of(), List.of());
    }

    public static FeedItemDto reaction(Type type, PersonDto user, LocalDateTime date, Long tripId, String countryCode, String text) {
        return new FeedItemDto(type, user, date, tripId, countryCode, null, 0, 0, false, text, null, List.of(), List.of());
    }
}
