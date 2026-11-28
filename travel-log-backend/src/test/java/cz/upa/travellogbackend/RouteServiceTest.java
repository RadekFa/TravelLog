package cz.upa.travellogbackend;

import cz.upa.travellogbackend.dto.RouteDto;
import cz.upa.travellogbackend.dto.RouteRequest;
import cz.upa.travellogbackend.exception.ForbiddenException;
import cz.upa.travellogbackend.model.*;
import cz.upa.travellogbackend.repository.CountryRepository;
import cz.upa.travellogbackend.repository.PlannedRouteRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import cz.upa.travellogbackend.service.AchievementService;
import cz.upa.travellogbackend.service.RouteService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.MockitoAnnotations;

import java.time.Clock;
import java.time.Instant;
import java.time.LocalDate;
import java.time.ZoneOffset;
import java.util.List;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

class RouteServiceTest {

    @Mock private PlannedRouteRepository routeRepository;
    @Mock private UserRepository userRepository;
    @Mock private CountryRepository countryRepository;
    @Mock private UserVisitedCountryRepository visitRepository;
    @Mock private AchievementService achievementService;

    private RouteService routeService;
    private User owner;

    // "dnes" je v testech pevně 26. 11. 2026
    private static final Clock CLOCK = Clock.fixed(Instant.parse("2026-11-26T10:00:00Z"), ZoneOffset.UTC);

    private static Country country(String code) {
        Country country = new Country();
        country.setIsoCode(code);
        return country;
    }

    private PlannedRoute route(RouteStop... stops) {
        PlannedRoute route = new PlannedRoute();
        route.setUser(owner);
        route.setName("Test route");
        route.replaceStops(List.of(stops));
        when(routeRepository.findById(1L)).thenReturn(Optional.of(route));
        return route;
    }

    private static RouteStop stop(String code, String from, String to) {
        return new RouteStop(country(code), from == null ? null : LocalDate.parse(from), to == null ? null : LocalDate.parse(to));
    }

    @BeforeEach
    void setUp() {
        MockitoAnnotations.openMocks(this);
        routeService = new RouteService(routeRepository, userRepository, countryRepository, visitRepository, achievementService, CLOCK);
        owner = new User();
        owner.setId(1L);
        owner.setEmail("owner@example.com");
        when(userRepository.findByEmail("owner@example.com")).thenReturn(Optional.of(owner));
        when(countryRepository.findById(any())).thenAnswer(inv -> Optional.of(country(inv.getArgument(0))));
        when(achievementService.syncAchievements(owner)).thenReturn(List.of());
    }

    @Test
    void completeRoute_ShouldCreateTripForEveryStop() {
        PlannedRoute route = route(stop("no", "2026-08-01", "2026-08-05"), stop("se", "2026-08-05", "2026-08-09"));

        RouteDto.Completion result = routeService.completeRoute("owner@example.com", 1L);

        ArgumentCaptor<UserVisitedCountry> visits = ArgumentCaptor.forClass(UserVisitedCountry.class);
        verify(visitRepository, times(2)).save(visits.capture());
        assertEquals(List.of("no", "se"), visits.getAllValues().stream().map(v -> v.getCountry().getIsoCode()).toList());
        assertEquals(LocalDate.parse("2026-08-05"), visits.getAllValues().get(0).getDepartureDate());
        assertTrue(route.isCompleted());
        assertEquals(2, result.createdTrips());
        verify(achievementService).syncAchievements(owner);
    }

    @Test
    void completeRoute_ShouldRequireDatesForAllStops() {
        route(stop("jp", "2026-04-01", "2026-04-10"), stop("kr", null, null));
        assertThrows(IllegalArgumentException.class, () -> routeService.completeRoute("owner@example.com", 1L));
        verify(visitRepository, never()).save(any());
    }

    @Test
    void completeRoute_FutureStopsBecomePlannedTripsLinkedToRoute() {
        PlannedRoute route = route(stop("hr", "2026-11-20", "2026-11-28"), stop("me", "2027-07-01", "2027-07-06"));

        RouteDto.Completion result = routeService.completeRoute("owner@example.com", 1L);

        ArgumentCaptor<UserVisitedCountry> visits = ArgumentCaptor.forClass(UserVisitedCountry.class);
        verify(visitRepository, times(2)).save(visits.capture());
        // obě cesty odkazují na trasu; zastávka v budoucnu je naplánovaná cesta
        assertTrue(visits.getAllValues().stream().allMatch(v -> v.getRoute() == route));
        assertEquals(2, result.createdTrips());
        assertEquals(1, result.plannedTrips());
        assertTrue(route.isCompleted());
    }

    @Test
    void completeRoute_ShouldNotCompleteTwice() {
        PlannedRoute route = route(stop("no", "2026-08-01", "2026-08-05"));
        route.markCompleted();
        assertThrows(IllegalArgumentException.class, () -> routeService.completeRoute("owner@example.com", 1L));
        verify(visitRepository, never()).save(any());
    }

    @Test
    void routes_ShouldBeAccessibleOnlyToOwner() {
        route(stop("no", "2026-08-01", "2026-08-05"));
        User stranger = new User();
        stranger.setId(2L);
        stranger.setEmail("stranger@example.com");
        when(userRepository.findByEmail("stranger@example.com")).thenReturn(Optional.of(stranger));

        assertThrows(ForbiddenException.class, () -> routeService.getRoute("stranger@example.com", 1L));
        assertThrows(ForbiddenException.class, () -> routeService.completeRoute("stranger@example.com", 1L));
        assertThrows(ForbiddenException.class, () -> routeService.deleteRoute("stranger@example.com", 1L));
        verify(routeRepository, never()).delete(any());
    }

    @Test
    void createRoute_ShouldKeepStopOrder() {
        when(routeRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        RouteRequest request = new RouteRequest("  Balkán  ", null, null, " ", List.of(
                new RouteRequest.Stop("HR", null, null),
                new RouteRequest.Stop("ba", null, null),
                new RouteRequest.Stop("me", null, null)));

        RouteDto route = routeService.createRoute("owner@example.com", request);

        assertEquals("Balkán", route.name());
        assertNull(route.note());
        assertEquals(List.of("hr", "ba", "me"), route.stops().stream().map(s -> s.country().getIsoCode()).toList());
        assertEquals(List.of(0, 1, 2), route.stops().stream().map(RouteDto.Stop::position).toList());
    }
}
