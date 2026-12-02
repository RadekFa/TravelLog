package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.dto.RecapDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.EntryMood;
import cz.upa.travellogbackend.model.RecapShare;
import cz.upa.travellogbackend.model.TripEntry;
import cz.upa.travellogbackend.model.TripPhoto;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.repository.RecapShareRepository;
import cz.upa.travellogbackend.repository.TripCommentRepository;
import cz.upa.travellogbackend.repository.TripLikeRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.temporal.ChronoUnit;
import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/*
Rok v cestování: shrnutí jednoho roku cestovatele (státy, kontinenty, dny na cestách, nejdelší a nejoblíbenější cesta,
fotky, zápisky, doprava) spočítané z jeho cest; shrnutí může autor sdílet do Aktivity
cizí shrnutí uvidí jen ten, komu ho autor sdílel (sdílené + soukromí profilu to dovoluje + nejsou zablokovaní)
*/
@Service
public class RecapService {

    static final int NOTE_MAX = 280;
    private static final int PHOTO_LIMIT = 8;
    private static final int FIRST_YEAR = 1900;

    private final UserRepository userRepository;
    private final UserVisitedCountryRepository visitRepository;
    private final TripLikeRepository likeRepository;
    private final TripCommentRepository commentRepository;
    private final RecapShareRepository shareRepository;
    private final PeopleMapper people;
    private final FileUrlSigner signer;

    public RecapService(UserRepository userRepository, UserVisitedCountryRepository visitRepository,
                        TripLikeRepository likeRepository, TripCommentRepository commentRepository,
                        RecapShareRepository shareRepository, PeopleMapper people, FileUrlSigner signer) {
        this.userRepository = userRepository;
        this.visitRepository = visitRepository;
        this.likeRepository = likeRepository;
        this.commentRepository = commentRepository;
        this.shareRepository = shareRepository;
        this.people = people;
        this.signer = signer;
    }

    @Transactional(readOnly = true)
    public RecapDto getMine(String email, int year) {
        User me = findUser(email);
        return build(me, me, checkYear(year));
    }

    // shrnutí jiného cestovatele: jen sdílené a jen pokud ho přihlášený smí vidět
    @Transactional(readOnly = true)
    public RecapDto getOf(String email, Long userId, int year) {
        User me = findUser(email);
        User owner = userRepository.findById(userId).filter(u -> !u.isBlocked())
                .orElseThrow(() -> new NotFoundException("Recap not found"));
        if (!owner.getId().equals(me.getId())) {
            boolean shared = shareRepository.findByUserIdAndYear(owner.getId(), year).isPresent();
            if (!shared || !people.canView(me, owner)) throw new NotFoundException("Recap not found");
        }
        return build(me, owner, year);
    }

    @Transactional
    public RecapDto share(String email, int year, String note) {
        User me = findUser(email);
        checkYear(year);
        String text = note == null || note.isBlank() ? null : note.strip();
        if (text != null && text.length() > NOTE_MAX) {
            throw new IllegalArgumentException("Share note must be at most " + NOTE_MAX + " characters");
        }
        if (yearTrips(visitRepository.findByUserId(me.getId()), year, LocalDate.now()).isEmpty()) {
            throw new IllegalArgumentException("A year without trips cannot be shared");
        }
        RecapShare share = shareRepository.findByUserIdAndYear(me.getId(), year)
                .orElseGet(() -> new RecapShare(me, year, null));
        share.setNote(text);
        shareRepository.save(share);
        return build(me, me, year);
    }

    @Transactional
    public RecapDto unshare(String email, int year) {
        User me = findUser(email);
        shareRepository.findByUserIdAndYear(me.getId(), year).ifPresent(shareRepository::delete);
        shareRepository.flush();
        return build(me, me, year);
    }

    // zkrácené shrnutí pro příspěvek v Aktivitě (bez reakcí a fotek)
    @Transactional(readOnly = true)
    public RecapDto.Summary summaryOf(User owner, int year) {
        Stats stats = compute(visitRepository.findByUserId(owner.getId()), year, LocalDate.now());
        return new RecapDto.Summary(year, stats.countries.size(), stats.newCountries.size(), stats.continents.size(),
                stats.days, stats.countries);
    }

    private RecapDto build(User viewer, User owner, int year) {
        boolean mine = viewer.getId().equals(owner.getId());
        LocalDate today = LocalDate.now();
        List<UserVisitedCountry> all = visitRepository.findByUserId(owner.getId());
        Stats stats = compute(all, year, today);
        List<Long> ids = stats.trips.stream().map(UserVisitedCountry::getId).toList();
        Map<Long, Long> likes = ids.isEmpty() ? Map.of() : toCounts(likeRepository.countByVisitIds(ids));
        Map<Long, Long> comments = ids.isEmpty() ? Map.of() : toCounts(commentRepository.countByVisitIds(ids));

        UserVisitedCountry mostLiked = stats.trips.stream()
                .filter(v -> likes.getOrDefault(v.getId(), 0L) > 0)
                .max(Comparator.comparingLong((UserVisitedCountry v) -> likes.getOrDefault(v.getId(), 0L))
                        .thenComparing(UserVisitedCountry::getArrivalDate))
                .orElse(null);
        List<String> photoUrls = stats.trips.stream()
                .map(v -> v.getPhotos().stream().filter(p -> !p.isVideo()).findFirst().orElse(null))
                .filter(Objects::nonNull)
                .limit(PHOTO_LIMIT)
                .map(p -> signer.signedUrl(p.getFilePath()))
                .toList();
        List<Integer> years = mine ? availableYears(all, today) : List.of();
        RecapShare share = shareRepository.findByUserIdAndYear(owner.getId(), year).orElse(null);
        Function<UserVisitedCountry, RecapDto.TripRef> ref = v -> v == null ? null
                : new RecapDto.TripRef(v.getId(), v.getCountry().getIsoCode(), v.getArrivalDate(), v.getDepartureDate(),
                        tripDays(v), likes.getOrDefault(v.getId(), 0L));
        PersonDto person = people.toPerson(viewer, owner);
        return new RecapDto(person, year, mine, stats.trips.size(), stats.countries, stats.newCountries, stats.continents,
                stats.days, stats.daysInYear, stats.topMonth, stats.topMonthDays,
                ref.apply(stats.longest), ref.apply(mostLiked), ref.apply(stats.trips.isEmpty() ? null : stats.trips.get(0)),
                stats.photos, stats.videos, stats.entries, stats.topMood,
                likes.values().stream().mapToLong(Long::longValue).sum(),
                comments.values().stream().mapToLong(Long::longValue).sum(),
                stats.transport, photoUrls, years,
                share == null ? null : share.getSharedAt(), share == null ? null : share.getNote());
    }

    // výpočet shrnutí bez databáze (testovatelný samostatně)
    record Stats(List<UserVisitedCountry> trips, List<String> countries, List<String> newCountries, List<String> continents,
                 int days, int daysInYear, Integer topMonth, int topMonthDays, UserVisitedCountry longest,
                 int photos, int videos, int entries, String topMood, Map<String, Long> transport) {}

    static Stats compute(List<UserVisitedCountry> all, int year, LocalDate today) {
        LocalDate start = LocalDate.of(year, 1, 1);
        LocalDate end = LocalDate.of(year, 12, 31).isBefore(today) ? LocalDate.of(year, 12, 31) : today;
        List<UserVisitedCountry> trips = yearTrips(all, year, today);

        // první návštěva každého státu v životě (jen cesty, které už začaly)
        Map<String, LocalDate> firstVisit = new HashMap<>();
        all.stream().filter(v -> !v.getArrivalDate().isAfter(today))
                .forEach(v -> firstVisit.merge(v.getCountry().getIsoCode(), v.getArrivalDate(), (a, b) -> a.isBefore(b) ? a : b));

        List<String> countries = trips.stream().map(v -> v.getCountry().getIsoCode()).distinct().toList();
        List<String> newCountries = countries.stream().filter(iso -> firstVisit.get(iso).getYear() == year).toList();
        List<String> continents = trips.stream().map(v -> v.getCountry().getContinent().name()).distinct().toList();

        // dny na cestách: každý den roku nejvýš jednou, i když se cesty překrývají
        Set<LocalDate> days = new TreeSet<>();
        for (UserVisitedCountry v : trips) {
            LocalDate from = v.getArrivalDate().isBefore(start) ? start : v.getArrivalDate();
            LocalDate to = v.getDepartureDate().isAfter(end) ? end : v.getDepartureDate();
            for (LocalDate d = from; !d.isAfter(to); d = d.plusDays(1)) days.add(d);
        }
        Map<Integer, Long> perMonth = days.stream().collect(Collectors.groupingBy(LocalDate::getMonthValue, Collectors.counting()));
        Map.Entry<Integer, Long> top = perMonth.entrySet().stream()
                .max(Map.Entry.<Integer, Long>comparingByValue().thenComparing(Map.Entry.comparingByKey(Comparator.reverseOrder())))
                .orElse(null);

        UserVisitedCountry longest = trips.stream()
                .max(Comparator.comparingInt(RecapService::tripDays).thenComparing(UserVisitedCountry::getArrivalDate, Comparator.reverseOrder()))
                .orElse(null);
        List<TripPhoto> photos = trips.stream().flatMap(v -> v.getPhotos().stream()).toList();
        List<TripEntry> entries = trips.stream().flatMap(v -> v.getEntries().stream())
                .filter(e -> e.getEntryDate().getYear() == year).toList();
        String topMood = entries.stream().map(TripEntry::getMood).filter(Objects::nonNull)
                .collect(Collectors.groupingBy(EntryMood::name, Collectors.counting()))
                .entrySet().stream().max(Map.Entry.<String, Long>comparingByValue().thenComparing(Map.Entry.comparingByKey()))
                .map(Map.Entry::getKey).orElse(null);
        Map<String, Long> transport = trips.stream().filter(v -> v.getTransportMode() != null)
                .collect(Collectors.groupingBy(v -> v.getTransportMode().name(), TreeMap::new, Collectors.counting()));
        int daysInYear = end.isBefore(start) ? 0 : (int) ChronoUnit.DAYS.between(start, end) + 1;

        return new Stats(trips, countries, newCountries, continents, days.size(), daysInYear,
                top == null ? null : top.getKey(), top == null ? 0 : top.getValue().intValue(), longest,
                (int) photos.stream().filter(p -> !p.isVideo()).count(), (int) photos.stream().filter(TripPhoto::isVideo).count(),
                entries.size(), topMood, transport);
    }

    // cesty, které už začaly a zasahují do roku, od nejstarší
    static List<UserVisitedCountry> yearTrips(List<UserVisitedCountry> all, int year, LocalDate today) {
        LocalDate start = LocalDate.of(year, 1, 1);
        LocalDate end = LocalDate.of(year, 12, 31);
        return all.stream()
                .filter(v -> !v.getArrivalDate().isAfter(today))
                .filter(v -> !v.getArrivalDate().isAfter(end) && !v.getDepartureDate().isBefore(start))
                .sorted(Comparator.comparing(UserVisitedCountry::getArrivalDate).thenComparing(UserVisitedCountry::getId,
                        Comparator.nullsLast(Comparator.naturalOrder())))
                .toList();
    }

    // roky, do kterých zasahuje aspoň jedna začatá cesta, od nejnovějšího
    static List<Integer> availableYears(List<UserVisitedCountry> all, LocalDate today) {
        TreeSet<Integer> years = new TreeSet<>(Comparator.reverseOrder());
        for (UserVisitedCountry v : all) {
            if (v.getArrivalDate().isAfter(today)) continue;
            LocalDate to = v.getDepartureDate().isAfter(today) ? today : v.getDepartureDate();
            for (int y = v.getArrivalDate().getYear(); y <= to.getYear(); y++) years.add(y);
        }
        return List.copyOf(years);
    }

    static int tripDays(UserVisitedCountry v) {
        return (int) ChronoUnit.DAYS.between(v.getArrivalDate(), v.getDepartureDate()) + 1;
    }

    private static int checkYear(int year) {
        if (year < FIRST_YEAR || year > LocalDate.now().getYear()) {
            throw new IllegalArgumentException("Unsupported year");
        }
        return year;
    }

    private static Map<Long, Long> toCounts(List<Object[]> rows) {
        Map<Long, Long> counts = new HashMap<>();
        for (Object[] row : rows) counts.put((Long) row[0], (Long) row[1]);
        return counts;
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
