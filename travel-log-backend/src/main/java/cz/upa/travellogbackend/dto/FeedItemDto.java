package cz.upa.travellogbackend.dto;

import java.time.LocalDateTime;

/**
 položka přehledu aktivity: nová cesta přítele (TRIP), získaný úspěch (ACHIEVEMENT),
 nebo reakce jiného uživatele na cestu přihlášeného uživatele (LIKE, COMMENT)
 podle typu je vyplněná cesta (tripId, countryCode), kód úspěchu, nebo text komentáře
 u cest přátel nese počty reakcí a zda je přihlášený uživatel už lajkoval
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
        String commentText
) {
    public enum Type { TRIP, ACHIEVEMENT, LIKE, COMMENT }

    public static FeedItemDto trip(PersonDto user, LocalDateTime date, Long tripId, String countryCode,
                                   long likes, long comments, boolean likedByMe) {
        return new FeedItemDto(Type.TRIP, user, date, tripId, countryCode, null, likes, comments, likedByMe, null);
    }

    public static FeedItemDto achievement(PersonDto user, LocalDateTime date, String code) {
        return new FeedItemDto(Type.ACHIEVEMENT, user, date, null, null, code, 0, 0, false, null);
    }

    public static FeedItemDto reaction(Type type, PersonDto user, LocalDateTime date, Long tripId, String countryCode, String text) {
        return new FeedItemDto(type, user, date, tripId, countryCode, null, 0, 0, false, text);
    }
}
