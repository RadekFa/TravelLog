package cz.upa.travellogbackend.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 Rok v cestování: shrnutí jednoho roku cestovatele spočítané z jeho cest
 počítají se jen cesty, které už začaly; dny se omezí na daný rok a nejvýš do dneška
 */
public record RecapDto(
        PersonDto user,
        int year,
        boolean mine,
        int trips,
        List<String> countries,          // státy roku v pořadí první návštěvy
        List<String> newCountries,       // státy navštívené poprvé v životě právě v tomto roce
        List<String> continents,
        int daysAbroad,                  // dny na cestách (každý den jednou, i když se cesty překrývají)
        int daysInYear,                  // dní roku do dneška (pro podíl roku na cestách)
        Integer topMonth,                // měsíc s nejvíce dny na cestách (1–12), null bez cest
        int topMonthDays,
        TripRef longestTrip,
        TripRef mostLikedTrip,
        TripRef firstTrip,
        int photos,
        int videos,
        int entries,
        String topMood,
        long likes,
        long comments,
        Map<String, Long> transport,     // způsob dopravy -> počet cest
        List<String> photoUrls,          // výběr fotek do koláže (nejvýš 8, z každé cesty jedna)
        List<Integer> availableYears,    // roky, za které má autor cesty (jen u vlastního shrnutí)
        LocalDateTime sharedAt,
        String shareNote
) {
    public record TripRef(Long id, String countryCode, LocalDate arrivalDate, LocalDate departureDate, int days, long likes) {}

    // zkrácené shrnutí pro příspěvek v Aktivitě
    public record Summary(int year, int countries, int newCountries, int continents, int daysAbroad, List<String> countryCodes) {}
}
