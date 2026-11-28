package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.PackingDtos;
import cz.upa.travellogbackend.dto.VisitDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.PackingItem;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.HashSet;
import java.util.Set;

/*
balicí seznam cesty (vidí ho jen vlastník)
položky z šablony se nepřidají dvakrát; maximální velikost seznamu hlídá MAX_ITEMS
po odškrtnutí se synchronizují úspěchy (celý sbalený seznam)
*/
@Service
public class PackingService {

    static final int MAX_ITEMS = 120;

    private final VisitService visitService;
    private final UserVisitedCountryRepository visitRepository;
    private final AchievementService achievementService;
    private final VisitMapper mapper;

    public PackingService(VisitService visitService, UserVisitedCountryRepository visitRepository,
                          AchievementService achievementService, VisitMapper mapper) {
        this.visitService = visitService;
        this.visitRepository = visitRepository;
        this.achievementService = achievementService;
        this.mapper = mapper;
    }

    @Transactional
    public VisitDto addItems(String email, Long visitId, PackingDtos.AddRequest request) {
        UserVisitedCountry visit = visitService.findOwnedVisit(email, visitId);
        Set<String> codes = new HashSet<>();
        visit.getPackingItems().forEach(i -> { if (i.getItemCode() != null) codes.add(i.getItemCode()); });
        for (PackingDtos.ItemRequest item : request.items()) {
            if (item.code() != null && !codes.add(item.code())) continue; // položka šablony už v seznamu je
            if (visit.getPackingItems().size() >= MAX_ITEMS) {
                throw new IllegalArgumentException("A packing list can have at most " + MAX_ITEMS + " items");
            }
            PackingItem packing = new PackingItem();
            packing.setCategory(item.category());
            packing.setItemCode(item.code());
            packing.setLabel(item.code() == null ? item.label().strip() : null);
            visit.addPackingItem(packing);
        }
        visitRepository.flush();
        return mapper.toDto(visit);
    }

    @Transactional
    public VisitService.VisitResult setPacked(String email, Long visitId, Long itemId, boolean packed) {
        UserVisitedCountry visit = visitService.findOwnedVisit(email, visitId);
        findItem(visit, itemId).setPacked(packed);
        visitRepository.flush();
        return new VisitService.VisitResult(mapper.toDto(visit), achievementService.syncAchievements(visit.getUser()));
    }

    @Transactional
    public VisitDto deleteItem(String email, Long visitId, Long itemId) {
        UserVisitedCountry visit = visitService.findOwnedVisit(email, visitId);
        visit.getPackingItems().remove(findItem(visit, itemId));
        visitRepository.flush();
        achievementService.syncAchievements(visit.getUser());
        return mapper.toDto(visit);
    }

    private PackingItem findItem(UserVisitedCountry visit, Long itemId) {
        return visit.getPackingItems().stream()
                .filter(i -> i.getId().equals(itemId))
                .findFirst()
                .orElseThrow(() -> new NotFoundException("Packing item not found"));
    }
}
