package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.model.*;
import org.junit.jupiter.api.Test;

import java.time.LocalDate;
import java.util.List;
import java.util.Map;

import static org.junit.jupiter.api.Assertions.*;

class RecapServiceTest {

    private static long ids = 1;

    private static UserVisitedCountry trip(String iso, Continent continent, String from, String to, TransportMode mode) {
        Country country = new Country();
        country.setIsoCode(iso);
        country.setContinent(continent);
        UserVisitedCountry v = new UserVisitedCountry();
        v.setId(ids++);
        v.setCountry(country);
        v.setArrivalDate(LocalDate.parse(from));
        v.setDepartureDate(LocalDate.parse(to));
        v.setTransportMode(mode);
        return v;
    }

    private static void entry(UserVisitedCountry v, String date, EntryMood mood) {
        TripEntry e = new TripEntry();
        e.setVisit(v);
        e.setEntryDate(LocalDate.parse(date));
        e.setMood(mood);
        v.getEntries().add(e);
    }

    private static void photo(UserVisitedCountry v, String type) {
        TripPhoto p = new TripPhoto();
        p.setVisit(v);
        p.setContentType(type);
        v.getPhotos().add(p);
    }

    @Test
    void compute_CountsYearClippedDaysNewCountriesAndHighlights() {
        LocalDate today = LocalDate.of(2026, 12, 2);
        UserVisitedCountry oldItaly = trip("it", Continent.EU, "2024-05-01", "2024-05-05", TransportMode.CAR);
        // přes Silvestra: do roku 2026 se počítají jen 2 dny
        UserVisitedCountry newYear = trip("at", Continent.EU, "2025-12-30", "2026-01-02", TransportMode.TRAIN);
        UserVisitedCountry italy = trip("it", Continent.EU, "2026-03-10", "2026-03-12", TransportMode.CAR);
        UserVisitedCountry japan = trip("jp", Continent.AS, "2026-07-01", "2026-07-14", TransportMode.PLANE);
        // překrývající se cesta: dny se počítají jen jednou
        UserVisitedCountry korea = trip("kr", Continent.AS, "2026-07-14", "2026-07-16", TransportMode.PLANE);
        UserVisitedCountry planned = trip("pt", Continent.EU, "2026-12-20", "2026-12-27", null);
        entry(japan, "2026-07-02", EntryMood.AMAZING);
        entry(japan, "2026-07-03", EntryMood.AMAZING);
        entry(italy, "2026-03-11", EntryMood.TIRED);
        photo(japan, "image/jpeg");
        photo(japan, "video/mp4");
        photo(italy, "image/png");

        var stats = RecapService.compute(List.of(oldItaly, newYear, italy, japan, korea, planned), 2026, today);

        assertEquals(List.of(newYear, italy, japan, korea), stats.trips(), "planned trip is not counted");
        assertEquals(List.of("at", "it", "jp", "kr"), stats.countries());
        assertEquals(List.of("jp", "kr"), stats.newCountries(), "Italy and Austria were visited before 2026");
        assertEquals(List.of("EU", "AS"), stats.continents());
        assertEquals(2 + 3 + 14 + 2, stats.days());
        assertEquals(336, stats.daysInYear(), "January 1 to December 2");
        assertEquals(7, stats.topMonth());
        assertEquals(16, stats.topMonthDays());
        assertEquals(japan, stats.longest());
        assertEquals(2, stats.photos());
        assertEquals(1, stats.videos());
        assertEquals(3, stats.entries());
        assertEquals("AMAZING", stats.topMood());
        assertEquals(Map.of("CAR", 1L, "PLANE", 2L, "TRAIN", 1L), stats.transport());
    }

    @Test
    void compute_EmptyYearHasNoHighlights() {
        var stats = RecapService.compute(List.of(trip("fr", Continent.EU, "2024-01-01", "2024-01-03", null)), 2025,
                LocalDate.of(2026, 1, 10));
        assertTrue(stats.trips().isEmpty());
        assertEquals(0, stats.days());
        assertNull(stats.topMonth());
        assertNull(stats.longest());
        assertNull(stats.topMood());
        assertEquals(365, stats.daysInYear());
    }

    @Test
    void availableYears_CoverEveryStartedTripYearNewestFirst() {
        LocalDate today = LocalDate.of(2026, 12, 2);
        var years = RecapService.availableYears(List.of(
                trip("at", Continent.EU, "2023-12-30", "2024-01-02", null),
                trip("jp", Continent.AS, "2026-07-01", "2026-07-14", null),
                trip("pt", Continent.EU, "2027-01-05", "2027-01-09", null)), today);
        assertEquals(List.of(2026, 2024, 2023), years);
    }
}
