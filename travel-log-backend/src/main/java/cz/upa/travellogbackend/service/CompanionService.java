package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.dto.VisitDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.TripCompanion;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.repository.FollowRepository;
import cz.upa.travellogbackend.repository.TripCompanionRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.LinkedHashSet;
import java.util.List;
import java.util.Set;

/*
spolucestující: autor cesty označí přátele, se kterými jel; označený to vidí na svém profilu a může se odebrat
označit jde jen přijaté přátele (ne sebe, ne zablokované účty), nejvýš MAX_COMPANIONS na cestu
*/
@Service
public class CompanionService {

    static final int MAX_COMPANIONS = 10;
    private static final int TAGGED_LIMIT = 50;

    public record TaggedTrip(PersonDto owner, VisitDto trip) {}

    private final UserVisitedCountryRepository visitRepository;
    private final TripCompanionRepository companionRepository;
    private final FollowRepository followRepository;
    private final UserRepository userRepository;
    private final PeopleMapper people;
    private final VisitMapper visitMapper;

    public CompanionService(UserVisitedCountryRepository visitRepository, TripCompanionRepository companionRepository,
                            FollowRepository followRepository, UserRepository userRepository,
                            PeopleMapper people, VisitMapper visitMapper) {
        this.visitRepository = visitRepository;
        this.companionRepository = companionRepository;
        this.followRepository = followRepository;
        this.userRepository = userRepository;
        this.people = people;
        this.visitMapper = visitMapper;
    }

    // nastaví seznam spolucestujících (nahradí dosavadní); už označení si zachovají datum označení
    @Transactional
    public List<VisitDto.Companion> setCompanions(String email, Long visitId, List<Long> userIds) {
        User me = findUser(email);
        UserVisitedCountry visit = visitRepository.findById(visitId)
                .filter(v -> v.getUser().getId().equals(me.getId()))
                .orElseThrow(() -> new NotFoundException("Trip not found"));
        Set<Long> wanted = new LinkedHashSet<>(userIds == null ? List.of() : userIds);
        if (wanted.size() > MAX_COMPANIONS) {
            throw new IllegalArgumentException("At most " + MAX_COMPANIONS + " companions per trip");
        }
        if (wanted.contains(me.getId())) {
            throw new IllegalArgumentException("You cannot tag yourself");
        }
        Set<Long> current = new LinkedHashSet<>();
        visit.getCompanions().forEach(c -> current.add(c.getUser().getId()));
        for (Long id : wanted) {
            if (current.contains(id)) continue;
            User friend = userRepository.findById(id).filter(u -> !u.isBlocked())
                    .orElseThrow(() -> new IllegalArgumentException("Only friends can be tagged"));
            // přátelé = vzájemné schválené sledování
            boolean accepted = followRepository.findByFollowerIdAndFollowedId(me.getId(), friend.getId()).filter(f -> f.isApproved()).isPresent()
                    && followRepository.findByFollowerIdAndFollowedId(friend.getId(), me.getId()).filter(f -> f.isApproved()).isPresent();
            if (!accepted || people.isBlockedBetween(me, friend)) {
                throw new IllegalArgumentException("Only friends can be tagged");
            }
            visit.getCompanions().add(new TripCompanion(visit, friend));
        }
        visit.getCompanions().removeIf(c -> !wanted.contains(c.getUser().getId()));
        visitRepository.flush();
        return visitMapper.toDto(visit).companions();
    }

    // označený se z cesty sám odebere
    @Transactional
    public void leave(String email, Long visitId) {
        User me = findUser(email);
        TripCompanion tag = companionRepository.findByVisitIdAndUserId(visitId, me.getId())
                .orElseThrow(() -> new NotFoundException("You are not tagged on this trip"));
        tag.getVisit().getCompanions().remove(tag);
    }

    // cesty, na kterých je přihlášený označený (jen ty, které smí vidět)
    @Transactional(readOnly = true)
    public List<TaggedTrip> tagged(String email) {
        User me = findUser(email);
        Set<Long> hidden = people.hiddenFrom(me);
        return companionRepository.findTaggedOf(me.getId(), PageRequest.of(0, TAGGED_LIMIT)).stream()
                .map(TripCompanion::getVisit)
                .filter(v -> !v.getUser().isBlocked() && !hidden.contains(v.getUser().getId()) && people.canView(me, v.getUser()))
                .map(v -> new TaggedTrip(people.toPerson(me, v.getUser()), visitMapper.toPublicDto(v)))
                .toList();
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
