package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.AdminDtos;
import cz.upa.travellogbackend.dto.PageResponse;
import cz.upa.travellogbackend.dto.ReportDtos;
import cz.upa.travellogbackend.model.ContentReport;
import cz.upa.travellogbackend.service.ReportService;
import jakarta.validation.Valid;
import cz.upa.travellogbackend.service.AdminService;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

import java.util.List;

// controller administrace: přehled provozu, moderace fotek a poznámek a záznam akcí administrátorů
// (správa uživatelů zůstává pod /api/users, kde je i stránkovaný seznam)
@RestController
@RequestMapping("/api/admin")
@PreAuthorize("hasRole('ADMIN')")
public class AdminController {

    private final AdminService adminService;
    private final ReportService reportService;

    public AdminController(AdminService adminService, ReportService reportService) {
        this.adminService = adminService;
        this.reportService = reportService;
    }

    // nahlášený obsah: nevyřízený (výchozí), nebo nedávno vyřízený
    @GetMapping("/reports")
    public List<ReportDtos.ReportedItem> getReports(@RequestParam(defaultValue = "false") boolean resolved) {
        return reportService.list(resolved);
    }

    @GetMapping("/reports/count")
    public java.util.Map<String, Long> countReports() {
        return java.util.Map.of("open", reportService.countOpen());
    }

    @PostMapping("/reports/{targetType}/{targetId}/resolve")
    public ResponseEntity<Void> resolveReport(@PathVariable ContentReport.TargetType targetType, @PathVariable Long targetId,
                                              @Valid @RequestBody ReportDtos.ResolveRequest request, Authentication auth) {
        reportService.resolve(auth.getName(), targetType, targetId, request.action());
        return ResponseEntity.noContent().build();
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

    @GetMapping("/activity")
    public List<AdminDtos.DailyActivity> getActivity(@RequestParam(defaultValue = "30") int days) {
        return adminService.getActivity(days);
    }

    @GetMapping("/users")
    public PageResponse<AdminDtos.UserRow> getUsers(@RequestParam(defaultValue = "") String query,
                                                    @RequestParam(defaultValue = "all") String status,
                                                    @RequestParam(defaultValue = "0") int page,
                                                    @RequestParam(defaultValue = "20") int size) {
        return adminService.getUsers(query, status, page, size);
    }

    // zablokování (POST) a odblokování (DELETE) účtu
    @PostMapping("/users/{id}/block")
    public ResponseEntity<Void> blockUser(@PathVariable Long id, Authentication auth) {
        adminService.blockUser(auth.getName(), id);
        return ResponseEntity.noContent().build();
    }

    @DeleteMapping("/users/{id}/block")
    public ResponseEntity<Void> unblockUser(@PathVariable Long id, Authentication auth) {
        adminService.unblockUser(auth.getName(), id);
        return ResponseEntity.noContent().build();
    }

    // historie přihlášení; userId zúží výpis na jednoho uživatele, failed=true jen na neúspěšné pokusy
    @GetMapping("/logins")
    public PageResponse<AdminDtos.LoginEntry> getLogins(@RequestParam(required = false) Long userId,
                                                        @RequestParam(defaultValue = "false") boolean failed,
                                                        @RequestParam(defaultValue = "0") int page,
                                                        @RequestParam(defaultValue = "20") int size) {
        return adminService.getLogins(userId, failed, page, size);
    }

    @GetMapping("/actions")
    public PageResponse<AdminDtos.Action> getActions(@RequestParam(defaultValue = "0") int page,
                                                     @RequestParam(defaultValue = "20") int size) {
        return adminService.getActions(page, size);
    }
}
