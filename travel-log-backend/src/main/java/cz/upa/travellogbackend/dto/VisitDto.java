package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.Country;
import cz.upa.travellogbackend.model.TransportMode;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 objekt pro přenos dat o cestě včetně poznámky a fotografií
 fotografie nesou podepsaný odkaz s omezenou platností, ne cestu k souboru na disku
 */
public record VisitDto(
        Long id,
        Country country,
        LocalDate arrivalDate,
        LocalDate departureDate,
        String note,
        TransportMode transportMode,
        List<Photo> photos
) {
    public record Photo(Long id, String url, String caption, LocalDateTime createdAt) {}
}
