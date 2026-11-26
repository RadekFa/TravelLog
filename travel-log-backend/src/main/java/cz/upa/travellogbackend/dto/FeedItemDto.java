package cz.upa.travellogbackend.dto;

import java.time.LocalDateTime;

/**
 položka přehledu aktivity přátel: nová cesta (TRIP) nebo získaný úspěch (ACHIEVEMENT)
 podle typu je vyplněná cesta (tripId, countryCode) nebo kód úspěchu
 */
public record FeedItemDto(
        Type type,
        PersonDto user,
        LocalDateTime date,
        Long tripId,
        String countryCode,
        String achievementCode
) {
    public enum Type { TRIP, ACHIEVEMENT }
}
