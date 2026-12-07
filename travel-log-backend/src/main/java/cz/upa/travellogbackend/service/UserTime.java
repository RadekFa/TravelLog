package cz.upa.travellogbackend.service;

import java.time.DateTimeException;
import java.time.Instant;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.ZoneId;

/*
kalendář uživatele: denní odměna, kolo štěstí, denní úkoly a týdenní/měsíční výzvy se obnovují
o půlnoci v časovém pásmu uživatele, ne serveru
- pásmo posílá prohlížeč v hlavičce X-Time-Zone (např. „Europe/Prague“); cestovateli se tak den
  přepne podle místa, kde právě je
- chybějící nebo neplatné pásmo (i posun mimo skutečný rozsah −12 až +14 hodin) = pásmo serveru
- časy vzniku záznamů (createdAt) ukládá server ve svém pásmu, proto se hranice dne uživatele
  převádějí do času serveru
- změnou pásma lze den „posunout“ nejvýš o jeden; odměny jsou vázané na datum, takže tím nic navíc nezíská
*/
public record UserTime(ZoneId zone) {

    public static final String HEADER = "X-Time-Zone";
    private static final int MIN_OFFSET = -12 * 3600;
    private static final int MAX_OFFSET = 14 * 3600;

    public static UserTime server() {
        return new UserTime(ZoneId.systemDefault());
    }

    public static UserTime of(String timeZone) {
        if (timeZone == null || timeZone.isBlank() || timeZone.length() > 64) return server();
        try {
            ZoneId zone = ZoneId.of(timeZone.trim());
            int offset = zone.getRules().getOffset(Instant.now()).getTotalSeconds();
            return offset < MIN_OFFSET || offset > MAX_OFFSET ? server() : new UserTime(zone);
        } catch (DateTimeException e) {
            return server();
        }
    }

    public LocalDate today() {
        return LocalDate.now(zone);
    }

    // půlnoc daného dne uživatele vyjádřená v čase serveru (pro porovnání s createdAt)
    public LocalDateTime startOf(LocalDate day) {
        return day.atStartOfDay(zone).withZoneSameInstant(ZoneId.systemDefault()).toLocalDateTime();
    }
}
