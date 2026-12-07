package cz.upa.travellogbackend.service;

import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.time.ZoneId;
import java.time.ZonedDateTime;

import static org.junit.jupiter.api.Assertions.*;

class UserTimeTest {

    @Test
    void of_ShouldUseBrowserZoneOrFallBackToServer() {
        assertEquals(ZoneId.of("Asia/Tokyo"), UserTime.of("Asia/Tokyo").zone());
        assertEquals(ZoneId.of("Pacific/Kiritimati"), UserTime.of("Pacific/Kiritimati").zone(), "+14 h je skutečné pásmo");

        ZoneId server = ZoneId.systemDefault();
        assertEquals(server, UserTime.of(null).zone());
        assertEquals(server, UserTime.of(" ").zone());
        assertEquals(server, UserTime.of("Mars/Olympus").zone());
        assertEquals(server, UserTime.of("+18:00").zone(), "posun mimo −12 až +14 h by jen posouval den");
        assertEquals(server, UserTime.of("x".repeat(100)).zone());
    }

    @Test
    void startOf_ShouldConvertUsersMidnightToServerTime() {
        UserTime tokyo = UserTime.of("Asia/Tokyo");
        LocalDate day = LocalDate.of(2026, 12, 7);

        // půlnoc v Tokiu je stejný okamžik, jen vyjádřený v pásmu serveru
        ZonedDateTime expected = day.atStartOfDay(ZoneId.of("Asia/Tokyo")).withZoneSameInstant(ZoneId.systemDefault());
        assertEquals(expected.toLocalDateTime(), tokyo.startOf(day));
        assertEquals(expected.toInstant(), tokyo.startOf(day).atZone(ZoneId.systemDefault()).toInstant());
    }

    @Test
    void today_ShouldFollowUsersZone() {
        // Kiritimati (+14 h) a Honolulu (−10 h) dělí přesně 24 hodin, takže mají vždy sousední data
        LocalDate east = UserTime.of("Pacific/Kiritimati").today();
        LocalDate west = UserTime.of("Pacific/Honolulu").today();
        assertEquals(1, west.until(east).getDays());
    }
}
