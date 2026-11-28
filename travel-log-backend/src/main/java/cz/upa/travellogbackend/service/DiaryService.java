package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.EntryRequest;
import cz.upa.travellogbackend.dto.VisitDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.TripEntry;
import cz.upa.travellogbackend.model.TripPhoto;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.List;
import java.util.Set;

/*
servisní vrstva deníku cesty: zápisky po dnech s náladou, místem a fotkami
zápisek může mít jen datum v termínu cesty a připojit lze jen fotky téže cesty
po každé změně se synchronizují úspěchy (počet zápisků, cesty popsané den po dni, města)
odpovědí je celá cesta, aby frontend jen nahradil svou kopii
*/
@Service
public class DiaryService {

    private final VisitService visitService;
    private final UserVisitedCountryRepository visitRepository;
    private final AchievementService achievementService;
    private final VisitMapper mapper;

    public DiaryService(VisitService visitService, UserVisitedCountryRepository visitRepository,
                        AchievementService achievementService, VisitMapper mapper) {
        this.visitService = visitService;
        this.visitRepository = visitRepository;
        this.achievementService = achievementService;
        this.mapper = mapper;
    }

    @Transactional
    public VisitService.VisitResult addEntry(String email, Long visitId, EntryRequest request) {
        UserVisitedCountry visit = visitService.findOwnedVisit(email, visitId);
        TripEntry entry = new TripEntry();
        visit.addEntry(entry);
        apply(visit, entry, request);
        visitRepository.flush(); // přidělí zápisku id dřív, než ho vrátíme klientovi
        return new VisitService.VisitResult(mapper.toDto(visit), achievementService.syncAchievements(visit.getUser()));
    }

    @Transactional
    public VisitService.VisitResult updateEntry(String email, Long visitId, Long entryId, EntryRequest request) {
        UserVisitedCountry visit = visitService.findOwnedVisit(email, visitId);
        apply(visit, findEntry(visit, entryId), request);
        visitRepository.flush();
        return new VisitService.VisitResult(mapper.toDto(visit), achievementService.syncAchievements(visit.getUser()));
    }

    @Transactional
    public VisitDto deleteEntry(String email, Long visitId, Long entryId) {
        UserVisitedCountry visit = visitService.findOwnedVisit(email, visitId);
        TripEntry entry = findEntry(visit, entryId);
        // fotky zápisku zůstávají v galerii cesty (v DB to samé zajistí ON DELETE SET NULL)
        visit.getPhotos().stream().filter(p -> p.getEntry() == entry).forEach(p -> p.setEntry(null));
        visit.getEntries().remove(entry);
        visitRepository.flush();
        achievementService.syncAchievements(visit.getUser());
        return mapper.toDto(visit);
    }

    private void apply(UserVisitedCountry visit, TripEntry entry, EntryRequest request) {
        if (request.entryDate().isBefore(visit.getArrivalDate()) || request.entryDate().isAfter(visit.getDepartureDate())) {
            throw new IllegalArgumentException("Entry date must be within the trip dates");
        }
        entry.setEntryDate(request.entryDate());
        entry.setTitle(blankToNull(request.title()));
        entry.setText(blankToNull(request.text()));
        entry.setMood(request.mood());
        String place = blankToNull(request.placeName());
        entry.setPlaceName(place);
        // souřadnice bez názvu místa nedávají smysl
        entry.setLatitude(place == null ? null : request.latitude());
        entry.setLongitude(place == null ? null : request.longitude());
        attachPhotos(visit, entry, request.photoIds() == null ? List.of() : request.photoIds());
    }

    // připojí vybrané fotky cesty k zápisku a ostatní od něj odpojí
    private void attachPhotos(UserVisitedCountry visit, TripEntry entry, List<Long> photoIds) {
        Set<Long> wanted = new HashSet<>(photoIds);
        Set<Long> known = new HashSet<>();
        for (TripPhoto photo : visit.getPhotos()) {
            known.add(photo.getId());
            if (wanted.contains(photo.getId())) {
                photo.setEntry(entry);
            } else if (photo.getEntry() == entry) {
                photo.setEntry(null);
            }
        }
        if (!known.containsAll(wanted)) {
            throw new NotFoundException("Photo not found");
        }
    }

    private TripEntry findEntry(UserVisitedCountry visit, Long entryId) {
        return visit.getEntries().stream()
                .filter(e -> e.getId().equals(entryId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Entry not found"));
    }

    private static String blankToNull(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }
}
