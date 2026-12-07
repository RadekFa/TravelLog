package cz.upa.travellogbackend.dto;

import java.time.LocalDateTime;
import java.util.List;

/**
 upozornění pro přihlášeného uživatele (zvoneček v horní liště)
 actor je ten, kdo akci udělal (u zásahu moderátora null); podle typu je vyplněná cesta (tripId, countryCode) a text komentáře,
 requestId se už nepoužívá (akce u sledování jdou podle id uživatele); unread = vzniklo po posledním otevření upozornění
 */
public record NotificationDto(
        Type type,
        PersonDto actor,
        LocalDateTime date,
        Long tripId,
        String countryCode,
        String text,
        Long requestId,
        boolean unread
) {
    public enum Type {
        TRIP_LIKE,        // lajk mé cesty
        TRIP_COMMENT,     // komentář u mé cesty
        COMMENT_REPLY,    // odpověď na můj komentář
        COMMENT_LIKE,     // lajk mého komentáře
        COMMENT_MENTION,  // někdo mě označil (@jméno) v komentáři u cizí cesty
        FOLLOW_REQUEST,   // žádost o sledování mého soukromého účtu
        NEW_FOLLOWER,     // někdo mě začal sledovat
        FOLLOW_ACCEPTED,  // moje žádost o sledování byla schválena
        TRIP_COMPANION,   // přítel mě označil jako spolucestujícího na své cestě
        MODERATION_COMMENT, // moderátor po nahlášení smazal můj komentář (actor je null)
        MODERATION_NOTE,    // moderátor po nahlášení smazal popisek mé cesty (actor je null)
        MODERATION_MESSAGE  // moderátor po nahlášení smazal mou zprávu (actor, cesta i text jsou null)
    }

    // seznam upozornění a počet nepřečtených
    public record Overview(long unread, List<NotificationDto> items) {}
}
