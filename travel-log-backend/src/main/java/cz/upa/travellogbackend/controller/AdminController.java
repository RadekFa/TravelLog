package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.AdminDtos;
import cz.upa.travellogbackend.dto.PageResponse;
import cz.upa.travellogbackend.service.AdminService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

// controller administrace: přehled provozu, moderace fotek a poznámek a záznam akcí administrátorů
// (správa uživatelů zůstává pod /api/users, kde je i stránkovaný seznam)
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;

    public AdminController(AdminService adminService) {
        this.adminService = adminService;
    }

    @GetMapping("/overview")
    public AdminDtos.Overview getOverview() {
        return adminService.getOverview();
    }

    @GetMapping("/photos")
    public PageResponse<AdminDtos.ModerationPhoto> getPhotos(@RequestParam(defaultValue = "0") int page,
                                                             @RequestParam(defaultValue = "24") int size) {
        return adminService.getRecentPhotos(page, size);
    }

    @DeleteMapping("/photos/{id}")
    public ResponseEntity<Void> deletePhoto(@PathVariable Long id, Authentication auth) {
        adminService.deletePhoto(auth.getName(), id);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/notes")
    public PageResponse<AdminDtos.ModerationNote> getNotes(@RequestParam(defaultValue = "0") int page,
                                                           @RequestParam(defaultValue = "20") int size) {
        return adminService.getRecentNotes(page, size);
    }

    // vymaže nevhodnou poznámku u cesty (cesta sama zůstane)
    @DeleteMapping("/notes/{tripId}")
    public ResponseEntity<Void> clearNote(@PathVariable Long tripId, Authentication auth) {
        adminService.clearNote(auth.getName(), tripId);
        return ResponseEntity.noContent().build();
    }

    @GetMapping("/actions")
    public PageResponse<AdminDtos.Action> getActions(@RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "20") int size) {
        return adminService.getActions(page, size);
    }
}
