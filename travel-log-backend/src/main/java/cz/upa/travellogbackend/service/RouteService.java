package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AchievementDto;
import cz.upa.travellogbackend.dto.RouteDto;
import cz.upa.travellogbackend.dto.RouteRequest;
import cz.upa.travellogbackend.exception.ForbiddenException;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.*;
import cz.upa.travellogbackend.repository.CountryRepository;
import cz.upa.travellogbackend.repository.PlannedRouteRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.Clock;
import java.time.LocalDate;
import java.util.List;

/*
servisní vrstva pro plánování budoucích tras
trasa patří jednomu uživateli a nikdo jiný ji nevidí ani nemění
převod trasy vytvoří z každé zastávky cestu s odkazem na trasu: proběhlé zastávky jako běžné cesty,
budoucí jako naplánované cesty s odpočtem (do statistik se započítají, až začnou); pak synchronizuje úspěchy
*/
@Service
public class RouteService {

    private static final Logger logger = LoggerFactory.getLogger(RouteService.class);

    private final PlannedRouteRepository routeRepository;
    private final UserRepository userRepository;
    private final CountryRepository countryRepository;
    private final UserVisitedCountryRepository visitRepository;
    private final AchievementService achievementService;
    private final Clock clock;

    @Autowired
    public RouteService(PlannedRouteRepository routeRepository, UserRepository userRepository,
                        CountryRepository countryRepository, UserVisitedCountryRepository visitRepository,
                        AchievementService achievementService) {
        this(routeRepository, userRepository, countryRepository, visitRepository, achievementService, Clock.systemDefaultZone());
    }

    // konstruktor s hodinami pro testy (pravidlo „jen to, co už začalo“ závisí na dnešním datu)
    public RouteService(PlannedRouteRepository routeRepository, UserRepository userRepository,
                        CountryRepository countryRepository, UserVisitedCountryRepository visitRepository,
                        AchievementService achievementService, Clock clock) {
        this.routeRepository = routeRepository;
        this.userRepository = userRepository;
        this.countryRepository = countryRepository;
        this.visitRepository = visitRepository;
        this.achievementService = achievementService;
        this.clock = clock;
    }

    @Transactional(readOnly = true)
    public List<RouteDto> getRoutes(String email) {
        User user = findUser(email);
        return routeRepository.findByUserIdOrderByCreatedAtDesc(user.getId()).stream().map(this::toDto).toList();
    }

    @Transactional(readOnly = true)
    public RouteDto getRoute(String email, Long routeId) {
        return toDto(findOwnedRoute(email, routeId));
    }

    @Transactional
    public RouteDto createRoute(String email, RouteRequest request) {
        PlannedRoute route = new PlannedRoute();
        route.setUser(findUser(email));
        apply(route, request);
        return toDto(routeRepository.save(route));
    }

    @Transactional
    public RouteDto updateRoute(String email, Long routeId, RouteRequest request) {
        PlannedRoute route = findOwnedRoute(email, routeId);
        apply(route, request);
        routeRepository.flush(); // přidělí novým zastávkám id dřív, než je vrátíme klientovi
        return toDto(route);
    }

    @Transactional
    public void deleteRoute(String email, Long routeId) {
        routeRepository.delete(findOwnedRoute(email, routeId));
    }

    // převede zastávky na cesty; všechny zastávky musí mít data příjezdu a odjezdu
    @Transactional
    public RouteDto.Completion completeRoute(String email, Long routeId) {
        PlannedRoute route = findOwnedRoute(email, routeId);
        if (route.isCompleted()) {
            throw new IllegalArgumentException("Route is already completed");
        }
        if (!route.getStops().stream().allMatch(RouteStop::hasDates)) {
            throw new IllegalArgumentException("All stops need arrival and departure dates");
        }
        // zastávky v budoucnu se stanou naplánovanými cestami
        LocalDate today = LocalDate.now(clock);
        int planned = 0;
        for (RouteStop stop : route.getStops()) {
            UserVisitedCountry visit = new UserVisitedCountry();
            visit.setUser(route.getUser());
            visit.setCountry(stop.getCountry());
            visit.setArrivalDate(stop.getArrivalDate());
            visit.setDepartureDate(stop.getDepartureDate());
            visit.setRoute(route);
            visitRepository.save(visit);
            if (stop.getArrivalDate().isAfter(today)) planned++;
        }
        route.markCompleted();
        visitRepository.flush();
        List<AchievementDto> newlyUnlocked = achievementService.syncAchievements(route.getUser());
        logger.info("Route {} converted: {} trips created ({} planned), {} achievements unlocked",
                route.getId(), route.getStops().size(), planned, newlyUnlocked.size());
        return new RouteDto.Completion(toDto(route), route.getStops().size(), planned, newlyUnlocked);
    }

    private void apply(PlannedRoute route, RouteRequest request) {
        route.setName(request.name().strip());
        route.setPlannedStart(request.plannedStart());
        route.setPlannedEnd(request.plannedEnd());
        route.setNote(request.note() == null || request.note().isBlank() ? null : request.note().strip());
        route.replaceStops(request.stops().stream()
                .map(s -> new RouteStop(findCountry(s.countryCode()), s.arrivalDate(), s.departureDate()))
                .toList());
    }

    private RouteDto toDto(PlannedRoute route) {
        List<RouteDto.Stop> stops = route.getStops().stream()
                .map(s -> new RouteDto.Stop(s.getId(), s.getPosition(), s.getCountry(), s.getArrivalDate(), s.getDepartureDate()))
                .toList();
        List<RouteDto.Trip> trips = route.getId() == null ? List.of() : visitRepository.findByRouteIdOrderByArrivalDateAsc(route.getId()).stream()
                .map(v -> new RouteDto.Trip(v.getId(), v.getCountry().getIsoCode(), v.getArrivalDate(), v.getDepartureDate()))
                .toList();
        return new RouteDto(route.getId(), route.getName(), route.getPlannedStart(), route.getPlannedEnd(),
                route.getNote(), route.getCreatedAt(), route.getCompletedAt(), stops, trips);
    }

    private PlannedRoute findOwnedRoute(String email, Long routeId) {
        PlannedRoute route = routeRepository.findById(routeId)
                .orElseThrow(() -> new NotFoundException("Route not found"));
        if (!route.getUser().getEmail().equals(email)) {
            throw new ForbiddenException("You can only manage your own routes");
        }
        return route;
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException("User not found"));
    }

    private Country findCountry(String countryCode) {
        return countryRepository.findById(countryCode.toLowerCase())
                .orElseThrow(() -> new NotFoundException("Country not found: " + countryCode));
    }
}
