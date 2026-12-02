package cz.upa.travellogbackend.dto;

import java.time.LocalDateTime;
import java.util.List;

/**
 profil jiného uživatele
 pokud nastavení soukromí nedovolí profil zobrazit, visible = false a obsah (rok registrace, cesty, úspěchy) je null;
 základní údaje (jméno, vztah) zůstanou, aby šlo poslat žádost o přátelství
 */
public record ProfileDto(
        PersonDto user,
        boolean visible,
        Integer registrationYear,
        List<VisitDto> trips,
        List<EarnedAchievement> achievements,
        // počty sledujících a sledovaných jsou vidět i u profilu, který jinak vidět není
        long followers,
        long following
) {
    public record EarnedAchievement(String code, LocalDateTime earnedAt) {}

    // jedna cesta jiného cestovatele pro detail cesty (jen pro čtení), s jejím autorem
    public record TripView(PersonDto owner, VisitDto trip) {}
}
