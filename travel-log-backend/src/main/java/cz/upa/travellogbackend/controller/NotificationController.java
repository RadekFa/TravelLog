package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.NotificationDto;
import cz.upa.travellogbackend.service.NotificationService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

// upozornění přihlášeného uživatele (zvoneček v horní liště)
@RestController
@RequestMapping("/api/notifications")
public class NotificationController {

    private final NotificationService notificationService;

    public NotificationController(NotificationService notificationService) {
        this.notificationService = notificationService;
    }

    @GetMapping
    public NotificationDto.Overview getNotifications(Authentication auth) {
        return notificationService.getNotifications(auth.getName());
    }

    // označí všechna dosavadní upozornění jako přečtená
    @PostMapping("/seen")
    public ResponseEntity<Void> markSeen(Authentication auth) {
        notificationService.markSeen(auth.getName());
        return ResponseEntity.noContent().build();
    }
}
