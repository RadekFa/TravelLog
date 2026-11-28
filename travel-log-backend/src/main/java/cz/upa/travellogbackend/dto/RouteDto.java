package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.Country;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 plánovaná trasa, jak ji vrací API (zastávky v pořadí trasy)
 */
public record RouteDto(
        Long id,
        String name,
        LocalDate plannedStart,
        LocalDate plannedEnd,
        String note,
        LocalDateTime createdAt,
        LocalDateTime completedAt,
        List<Stop> stops,
        // cesty, které z trasy vznikly převodem (naplánované i proběhlé)
        List<Trip> trips
) {
    public record Stop(Long id, int position, Country country, LocalDate arrivalDate, LocalDate departureDate) {}

    public record Trip(Long id, String countryCode, LocalDate arrivalDate, LocalDate departureDate) {}

    // výsledek převodu trasy: trasa, počet vytvořených cest (z toho naplánovaných) a nově získané úspěchy
    public record Completion(RouteDto route, int createdTrips, int plannedTrips, List<AchievementDto> newlyUnlocked) {}
}
