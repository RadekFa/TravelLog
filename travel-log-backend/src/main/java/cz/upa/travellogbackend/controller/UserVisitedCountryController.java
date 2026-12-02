package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.BudgetDtos;
import cz.upa.travellogbackend.dto.EntryRequest;
import cz.upa.travellogbackend.dto.PackingDtos;
import cz.upa.travellogbackend.dto.PhotoCaptionRequest;
import cz.upa.travellogbackend.dto.VisitDto;
import cz.upa.travellogbackend.dto.VisitRequest;
import cz.upa.travellogbackend.service.BudgetService;
import cz.upa.travellogbackend.service.CompanionService;
import cz.upa.travellogbackend.service.DiaryService;
import cz.upa.travellogbackend.service.PackingService;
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
    private final DiaryService diaryService;
    private final BudgetService budgetService;
    private final PackingService packingService;
    private final CompanionService companionService;

    public UserVisitedCountryController(VisitService visitService, DiaryService diaryService, BudgetService budgetService,
                                        PackingService packingService, CompanionService companionService) {
        this.visitService = visitService;
        this.diaryService = diaryService;
        this.budgetService = budgetService;
        this.packingService = packingService;
        this.companionService = companionService;
    }

    public record CompanionsRequest(java.util.List<Long> userIds) {}

    // spolucestující: autor nastaví, se kterými přáteli jel (nahradí dosavadní seznam)
    @PutMapping("/{id}/companions")
    public List<VisitDto.Companion> setCompanions(@PathVariable Long id, @RequestBody CompanionsRequest request, Authentication authentication) {
        return companionService.setCompanions(authentication.getName(), id, request.userIds());
    }

    // označený se z cizí cesty odebere
    @DeleteMapping("/{id}/companions/me")
    public ResponseEntity<Void> leaveTrip(@PathVariable Long id, Authentication authentication) {
        companionService.leave(authentication.getName(), id);
        return ResponseEntity.noContent().build();
    }

    // cizí cesty, na kterých mě autor označil
    @GetMapping("/tagged")
    public List<CompanionService.TaggedTrip> getTaggedTrips(Authentication authentication) {
        return companionService.tagged(authentication.getName());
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

    // zápisky deníku cesty; odpovědí je celá cesta (u uložení i nově získané úspěchy)
    @PostMapping("/{id}/entries")
    public VisitService.VisitResult addEntry(@PathVariable Long id, @Valid @RequestBody EntryRequest request, Authentication authentication) {
        logger.info("User {} is adding a diary entry to visit ID {}.", authentication.getName(), id);
        return diaryService.addEntry(authentication.getName(), id, request);
    }

    @PutMapping("/{id}/entries/{entryId}")
    public VisitService.VisitResult updateEntry(@PathVariable Long id, @PathVariable Long entryId,
                                                @Valid @RequestBody EntryRequest request, Authentication authentication) {
        return diaryService.updateEntry(authentication.getName(), id, entryId, request);
    }

    // balicí seznam: přidání položek (i celý návrh najednou), odškrtnutí, smazání
    @PostMapping("/{id}/packing")
    public VisitDto addPackingItems(@PathVariable Long id, @Valid @RequestBody PackingDtos.AddRequest request, Authentication authentication) {
        return packingService.addItems(authentication.getName(), id, request);
    }

    @PutMapping("/{id}/packing/{itemId}")
    public VisitService.VisitResult setPacked(@PathVariable Long id, @PathVariable Long itemId,
                                              @Valid @RequestBody PackingDtos.PackedRequest request, Authentication authentication) {
        return packingService.setPacked(authentication.getName(), id, itemId, request.packed());
    }

    @DeleteMapping("/{id}/packing/{itemId}")
    public VisitDto deletePackingItem(@PathVariable Long id, @PathVariable Long itemId, Authentication authentication) {
        return packingService.deleteItem(authentication.getName(), id, itemId);
    }

    // rozpočet cesty: plánovaná částka a výdaje
    @PutMapping("/{id}/budget")
    public VisitDto setBudget(@PathVariable Long id, @Valid @RequestBody BudgetDtos.BudgetRequest request, Authentication authentication) {
        return budgetService.setBudget(authentication.getName(), id, request);
    }

    @PostMapping("/{id}/expenses")
    public VisitService.VisitResult addExpense(@PathVariable Long id, @Valid @RequestBody BudgetDtos.ExpenseRequest request,
                                               Authentication authentication) {
        return budgetService.addExpense(authentication.getName(), id, request);
    }

    @DeleteMapping("/{id}/expenses/{expenseId}")
    public VisitDto deleteExpense(@PathVariable Long id, @PathVariable Long expenseId, Authentication authentication) {
        return budgetService.deleteExpense(authentication.getName(), id, expenseId);
    }

    @DeleteMapping("/{id}/entries/{entryId}")
    public VisitDto deleteEntry(@PathVariable Long id, @PathVariable Long entryId, Authentication authentication) {
        logger.info("User {} is deleting diary entry ID {} from visit ID {}.", authentication.getName(), entryId, id);
        return diaryService.deleteEntry(authentication.getName(), id, entryId);
    }
}
