package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.VisitDto;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.springframework.stereotype.Component;

import java.util.List;

/*
převod cesty na DTO pro API
fotky dostanou podepsané odkazy; volající odpovídá za to, že má čtenář k cestě přístup
(vlastník, nebo uživatel, kterému to dovoluje nastavení soukromí)
deník se zobrazuje stejně jako poznámka cesty, tedy podle nastavení soukromí profilu
*/
@Component
public class VisitMapper {

    private final FileUrlSigner signer;

    public VisitMapper(FileUrlSigner signer) {
        this.signer = signer;
    }

    // cesta pro jejího vlastníka (včetně odkazu na soukromou trasu)
    public VisitDto toDto(UserVisitedCountry visit) {
        return toDto(visit, true);
    }

    // cesta pro ostatní (profil přítele): bez odkazu na trasu a bez rozpočtu
    public VisitDto toPublicDto(UserVisitedCountry visit) {
        return toDto(visit, false);
    }

    private VisitDto toDto(UserVisitedCountry visit, boolean withRoute) {
        List<VisitDto.Photo> photos = visit.getPhotos().stream()
                .map(p -> new VisitDto.Photo(p.getId(), signer.signedUrl(p.getFilePath()), p.getCaption(), p.getCreatedAt(),
                        p.getEntry() == null ? null : p.getEntry().getId(), p.isVideo()))
                .toList();
        List<VisitDto.Entry> entries = visit.getEntries().stream()
                .map(e -> new VisitDto.Entry(e.getId(), e.getEntryDate(), e.getTitle(), e.getText(), e.getMood(),
                        e.getPlaceName(), e.getLatitude(), e.getLongitude()))
                .toList();
        return new VisitDto(visit.getId(), visit.getCountry(), visit.getArrivalDate(), visit.getDepartureDate(),
                visit.getNote(), visit.getTransportMode(), photos, entries,
                withRoute && visit.getRoute() != null ? visit.getRoute().getId() : null,
                withRoute && visit.getRoute() != null ? visit.getRoute().getName() : null,
                withRoute ? visit.getBudgetAmount() : null,
                withRoute ? visit.getBudgetCurrency() : null,
                withRoute ? visit.getExpenses().stream()
                        .map(e -> new VisitDto.Expense(e.getId(), e.getCategory(), e.getAmount(), e.getCurrency(), e.getNote(), e.getCreatedAt()))
                        .toList() : List.of(),
                withRoute ? visit.getPackingItems().stream()
                        .map(i -> new VisitDto.Packing(i.getId(), i.getCategory(), i.getItemCode(), i.getLabel(), i.isPacked()))
                        .toList() : List.of(),
                visit.getCompanions().stream()
                        .filter(c -> !c.getUser().isBlocked())
                        .map(c -> new VisitDto.Companion(c.getUser().getId(), c.getUser().getUsername()))
                        .toList());
    }
}
