package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.PhotoCaptionRequest;
import cz.upa.travellogbackend.dto.VisitDto;
import cz.upa.travellogbackend.dto.VisitRequest;
import cz.upa.travellogbackend.service.VisitService;
import jakarta.validation.Valid;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

// controller pro správu cest přihlášeného uživatele (záznam, úprava, smazání)
// a jejich fotodokumentace; logiku a kontrolu vlastnictví zajišťuje VisitService
@RestController
@RequestMapping("/api/visits")
public class UserVisitedCountryController {

    private static final Logger logger = LoggerFactory.getLogger(UserVisitedCountryController.class);
    private final VisitService visitService;

    public UserVisitedCountryController(VisitService visitService) {
        this.visitService = visitService;
    }

    @GetMapping("/my-visits")
    public List<VisitDto> getMyVisits(Authentication authentication) {
        logger.info("Fetching trip history for user: {}", authentication.getName());
        return visitService.getVisits(authentication.getName());
    }

    @PostMapping("/add")
    public VisitService.VisitResult addVisit(@Valid @RequestBody VisitRequest request, Authentication authentication) {
        logger.info("User {} is adding a new visit for country: {}", authentication.getName(), request.getCountryCode());
        VisitService.VisitResult result = visitService.addVisit(authentication.getName(), request);
        logger.info("Visit record ID {} saved. Newly unlocked achievements: {}", result.visit().id(), result.newlyUnlocked().size());
        return result;
    }

    @PutMapping("/{id}")
    public VisitService.VisitResult updateVisit(@PathVariable Long id, @Valid @RequestBody VisitRequest request, Authentication authentication) {
        logger.info("User {} is updating visit record ID {}.", authentication.getName(), id);
        return visitService.updateVisit(authentication.getName(), id, request);
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<Void> deleteVisit(@PathVariable Long id, Authentication authentication) {
        visitService.deleteVisit(authentication.getName(), id);
        logger.info("User {} deleted visit record ID {}.", authentication.getName(), id);
        return ResponseEntity.ok().build();
    }

    // nahrání jedné nebo více fotek k cestě (multipart, pole "files")
    @PostMapping(value = "/{id}/photos", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public VisitDto uploadPhotos(@PathVariable Long id, @RequestParam("files") List<MultipartFile> files, Authentication authentication) {
        logger.info("User {} is uploading {} photo(s) to visit ID {}.", authentication.getName(), files.size(), id);
        return visitService.addPhotos(authentication.getName(), id, files);
    }

    @PutMapping("/{id}/photos/{photoId}")
    public VisitDto updatePhotoCaption(@PathVariable Long id, @PathVariable Long photoId,
                                       @Valid @RequestBody PhotoCaptionRequest request, Authentication authentication) {
        return visitService.updatePhotoCaption(authentication.getName(), id, photoId, request.caption());
    }

    @DeleteMapping("/{id}/photos/{photoId}")
    public VisitDto deletePhoto(@PathVariable Long id, @PathVariable Long photoId, Authentication authentication) {
        logger.info("User {} is deleting photo ID {} from visit ID {}.", authentication.getName(), photoId, id);
        return visitService.deletePhoto(authentication.getName(), id, photoId);
    }
}
