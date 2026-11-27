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
*/
@Component
public class VisitMapper {

    private final FileUrlSigner signer;

    public VisitMapper(FileUrlSigner signer) {
        this.signer = signer;
    }

    public VisitDto toDto(UserVisitedCountry visit) {
        List<VisitDto.Photo> photos = visit.getPhotos().stream()
                .map(p -> new VisitDto.Photo(p.getId(), signer.signedUrl(p.getFilePath()), p.getCaption(), p.getCreatedAt()))
                .toList();
        return new VisitDto(visit.getId(), visit.getCountry(), visit.getArrivalDate(), visit.getDepartureDate(),
                visit.getNote(), visit.getTransportMode(), photos);
    }
}
