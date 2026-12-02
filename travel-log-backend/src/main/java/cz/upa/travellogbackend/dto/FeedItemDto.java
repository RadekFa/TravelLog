package cz.upa.travellogbackend.dto;

import java.time.LocalDateTime;
import java.util.List;

/**
 položka přehledu aktivity: nová cesta (TRIP), získaný úspěch (ACHIEVEMENT) nebo sdílený Rok v cestování (RECAP) přítele či cestovatele sdílejícího se všemi
 u cesty nese počty reakcí a zda je přihlášený uživatel už lajkoval,
 samotnou cestu (fotky, poznámka, deník), první lajkující a poslední komentáře pro náhled příspěvku
 u úspěchu (jen sdíleného) a shrnutí roku nese popisek, který k němu autor napsal; u shrnutí roku i jeho čísla
 (reakce ostatních na vlastní cesty jsou v upozorněních, viz NotificationDto)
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
        VisitDto trip,
        List<PersonDto> likers,
        List<CommentPreview> latestComments,
        String note,
        RecapDto.Summary recap
) {
    // komentář nejvyšší úrovně v náhledu: upravený (edited), smí ho upravit (canEdit = autor) nebo smazat (autor, administrátor),
    // jeho lajky a počet odpovědí
    public record CommentPreview(Long id, PersonDto author, String text, LocalDateTime createdAt,
                                 boolean edited, boolean canEdit, boolean canDelete,
                                 long likes, boolean likedByMe, long replies, List<MentionDto> mentions) {}

    public enum Type { TRIP, ACHIEVEMENT, RECAP }

    public static FeedItemDto trip(PersonDto user, LocalDateTime date, VisitDto trip, long likes, long comments,
                                   boolean likedByMe, List<PersonDto> likers, List<CommentPreview> latestComments) {
        return new FeedItemDto(Type.TRIP, user, date, trip.id(), trip.country().getIsoCode(), null, likes, comments, likedByMe,
                trip, likers, latestComments, null, null);
    }

    public static FeedItemDto achievement(PersonDto user, LocalDateTime date, String code, String note) {
        return new FeedItemDto(Type.ACHIEVEMENT, user, date, null, null, code, 0, 0, false, null, List.of(), List.of(), note, null);
    }

    public static FeedItemDto recap(PersonDto user, LocalDateTime date, RecapDto.Summary recap, String note) {
        return new FeedItemDto(Type.RECAP, user, date, null, null, null, 0, 0, false, null, List.of(), List.of(), note, recap);
    }
}
