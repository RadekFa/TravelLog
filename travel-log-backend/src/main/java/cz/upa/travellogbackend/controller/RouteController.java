package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.RouteDto;
import cz.upa.travellogbackend.dto.RouteRequest;
import cz.upa.travellogbackend.service.RouteService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// controller pro plánované trasy přihlášeného uživatele
@RestController
@RequestMapping("/api/routes")
public class RouteController {

    private static final Logger logger = LoggerFactory.getLogger(RouteController.class);
    private final RouteService routeService;

    public RouteController(RouteService routeService) {
        this.routeService = routeService;
    }

    @GetMapping
    public List<RouteDto> getRoutes(Authentication auth) {
        return routeService.getRoutes(auth.getName());
    }

    @GetMapping("/{id}")
    public RouteDto getRoute(@PathVariable Long id, Authentication auth) {
        return routeService.getRoute(auth.getName(), id);
    }

    @PostMapping
    public ResponseEntity<RouteDto> createRoute(@Valid @RequestBody RouteRequest request, Authentication auth) {
        logger.info("User {} is creating route '{}' with {} stops", auth.getName(), request.name(), request.stops().size());
        return ResponseEntity.status(HttpStatus.CREATED).body(routeService.createRoute(auth.getName(), request));
    }

    @PutMapping("/{id}")
    public RouteDto updateRoute(@PathVariable Long id, @Valid @RequestBody RouteRequest request, Authentication auth) {
        return routeService.updateRoute(auth.getName(), id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteRoute(@PathVariable Long id, Authentication auth) {
        routeService.deleteRoute(auth.getName(), id);
        return ResponseEntity.noContent().build();
    }

    // dokončení trasy: zastávky se převedou na skutečné cesty
    @PostMapping("/{id}/complete")
    public RouteDto.Completion completeRoute(@PathVariable Long id, Authentication auth) {
        return routeService.completeRoute(auth.getName(), id);
    }
}
