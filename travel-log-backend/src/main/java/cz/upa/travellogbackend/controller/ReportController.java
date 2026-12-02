package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.ReportDtos;
import cz.upa.travellogbackend.service.ReportService;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;

/*
nahlášení nevhodného obsahu uživatelem (vyřizuje ho administrátor v /api/admin/reports)
*/
@RestController
@RequestMapping("/api/reports")
public class ReportController {

    private final ReportService reportService;

    public ReportController(ReportService reportService) {
        this.reportService = reportService;
    }

    @PostMapping
    public ResponseEntity<Void> report(@Valid @RequestBody ReportDtos.ReportRequest request, Authentication auth) {
        reportService.report(auth.getName(), request);
        return ResponseEntity.noContent().build();
    }
}
