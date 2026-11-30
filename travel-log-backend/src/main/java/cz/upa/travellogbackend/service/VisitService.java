package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AchievementDto;
import cz.upa.travellogbackend.dto.VisitDto;
import cz.upa.travellogbackend.dto.VisitRequest;
import cz.upa.travellogbackend.exception.ForbiddenException;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.Country;
import cz.upa.travellogbackend.model.TripPhoto;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.repository.CountryRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import cz.upa.travellogbackend.storage.FileStorageService;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.List;

/*
servisní vrstva pro správu cest uživatele včetně poznámek a fotodokumentace
každá operace ověřuje, že cesta patří přihlášenému uživateli
po každé změně cest synchronizuje získané úspěchy
fotky ukládá do úložiště pod adresář users/{uživatel}/trips/{cesta}, mazání souborů proběhne až po potvrzení transakce
*/
@Service
public class VisitService {

    private final UserVisitedCountryRepository visitRepository;
    private final UserRepository userRepository;
    private final CountryRepository countryRepository;
    private final AchievementService achievementService;
    private final FileStorageService storage;
    private final VisitMapper mapper;
    private final int maxPhotosPerTrip;
    private final long maxImageBytes;
    private final long maxVideoBytes;

    public VisitService(UserVisitedCountryRepository visitRepository,
                        UserRepository userRepository,
                        CountryRepository countryRepository,
                        AchievementService achievementService,
                        FileStorageService storage,
                        VisitMapper mapper,
                        @Value("${app.storage.max-photos-per-trip}") int maxPhotosPerTrip,
                        @Value("${app.storage.max-image-mb}") long maxImageMb,
                        @Value("${app.storage.max-video-mb}") long maxVideoMb) {
        this.visitRepository = visitRepository;
        this.userRepository = userRepository;
        this.countryRepository = countryRepository;
        this.achievementService = achievementService;
        this.storage = storage;
        this.mapper = mapper;
        this.maxPhotosPerTrip = maxPhotosPerTrip;
        this.maxImageBytes = maxImageMb * 1024 * 1024;
        this.maxVideoBytes = maxVideoMb * 1024 * 1024;
    }

    // výsledek uložení cesty: cesta a úspěchy, které uživatel touto změnou získal
    public record VisitResult(VisitDto visit, List<AchievementDto> newlyUnlocked) {}

    @Transactional(readOnly = true)
    public List<VisitDto> getVisits(String email) {
        User user = findUser(email);
        return visitRepository.findByUserId(user.getId()).stream().map(this::toDto).toList();
    }

    @Transactional
    public VisitResult addVisit(String email, VisitRequest request) {
        User user = findUser(email);
        UserVisitedCountry visit = new UserVisitedCountry();
        visit.setUser(user);
        apply(visit, request);
        UserVisitedCountry saved = visitRepository.save(visit);
        return new VisitResult(toDto(saved), achievementService.syncAchievements(user));
    }

    @Transactional
    public VisitResult updateVisit(String email, Long visitId, VisitRequest request) {
        UserVisitedCountry visit = findOwnedVisit(email, visitId);
        apply(visit, request);
        return new VisitResult(toDto(visit), achievementService.syncAchievements(visit.getUser()));
    }

    @Transactional
    public void deleteVisit(String email, Long visitId) {
        UserVisitedCountry visit = findOwnedVisit(email, visitId);
        User user = visit.getUser();
        visitRepository.delete(visit);
        storage.deleteAfterCommit(visitDirectory(visit));
        achievementService.syncAchievements(user);
    }

    @Transactional
    public VisitDto addPhotos(String email, Long visitId, List<MultipartFile> files) {
        UserVisitedCountry visit = findOwnedVisit(email, visitId);
        if (files == null || files.isEmpty()) {
            throw new IllegalArgumentException("No files uploaded");
        }
        if (visit.getPhotos().size() + files.size() > maxPhotosPerTrip) {
            throw new IllegalArgumentException("A trip can have at most " + maxPhotosPerTrip + " photos");
        }
        // fotky i videa (galerie cesty); formát a velikost hlídá úložiště
        for (MultipartFile file : files) {
            FileStorageService.StoredMedia stored = storage.storeMedia(file, visitDirectory(visit), maxImageBytes, maxVideoBytes);
            TripPhoto photo = new TripPhoto();
            photo.setFilePath(stored.path());
            photo.setContentType(stored.contentType());
            photo.setSizeBytes(stored.size());
            visit.addPhoto(photo);
        }
        visitRepository.flush(); // přidělí fotkám id dřív, než je vrátíme klientovi
        achievementService.syncAchievements(visit.getUser()); // úspěchy za počet fotek
        return toDto(visit);
    }

    @Transactional
    public VisitDto updatePhotoCaption(String email, Long visitId, Long photoId, String caption) {
        UserVisitedCountry visit = findOwnedVisit(email, visitId);
        findPhoto(visit, photoId).setCaption(blankToNull(caption));
        return toDto(visit);
    }

    @Transactional
    public VisitDto deletePhoto(String email, Long visitId, Long photoId) {
        UserVisitedCountry visit = findOwnedVisit(email, visitId);
        TripPhoto photo = findPhoto(visit, photoId);
        visit.getPhotos().remove(photo);
        storage.deleteAfterCommit(photo.getFilePath());
        visitRepository.flush();
        achievementService.syncAchievements(visit.getUser());
        return toDto(visit);
    }

    private void apply(UserVisitedCountry visit, VisitRequest request) {
        // zápisky deníku musí zůstat v termínu cesty
        boolean entryOutside = visit.getEntries().stream().anyMatch(e ->
                e.getEntryDate().isBefore(request.getArrivalDate()) || e.getEntryDate().isAfter(request.getDepartureDate()));
        if (entryOutside) {
            throw new IllegalArgumentException("Trip has diary entries outside the new dates");
        }
        visit.setCountry(findCountry(request.getCountryCode()));
        visit.setArrivalDate(request.getArrivalDate());
        visit.setDepartureDate(request.getDepartureDate());
        visit.setNote(blankToNull(request.getNote()));
        visit.setTransportMode(request.getTransportMode());
    }

    private VisitDto toDto(UserVisitedCountry visit) {
        return mapper.toDto(visit);
    }

    private String visitDirectory(UserVisitedCountry visit) {
        return "users/" + visit.getUser().getId() + "/trips/" + visit.getId();
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email)
                .orElseThrow(() -> new NotFoundException("User not found"));
    }

    // cesta přihlášeného uživatele (používá i DiaryService)
    UserVisitedCountry findOwnedVisit(String email, Long visitId) {
        UserVisitedCountry visit = visitRepository.findById(visitId)
                .orElseThrow(() -> new NotFoundException("Visit not found"));
        if (!visit.getUser().getEmail().equals(email)) {
            throw new ForbiddenException("You can only manage your own visits");
        }
        return visit;
    }

    private TripPhoto findPhoto(UserVisitedCountry visit, Long photoId) {
        return visit.getPhotos().stream()
                .filter(p -> p.getId().equals(photoId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Photo not found"));
    }

    private Country findCountry(String countryCode) {
        return countryRepository.findById(countryCode.toLowerCase())
                .orElseThrow(() -> new NotFoundException("Country not found"));
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
