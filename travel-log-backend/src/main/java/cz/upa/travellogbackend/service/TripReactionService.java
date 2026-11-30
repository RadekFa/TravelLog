package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AchievementDto;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.dto.TripReactionsDto;
import cz.upa.travellogbackend.exception.ForbiddenException;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.TripComment;
import cz.upa.travellogbackend.model.TripLike;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.repository.TripCommentRepository;
import cz.upa.travellogbackend.repository.TripLikeRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.ArrayList;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/*
reakce na cesty: lajky a komentáře
reagovat smí vlastník cesty (jen komentovat) a každý, komu nastavení soukromí dovoluje vidět vlastníkův profil
reakce zablokovaných uživatelů se nezobrazují; komentář smaže autor, vlastník cesty nebo administrátor
po každé reakci se synchronizují úspěchy vlastníka (lajky) i reagujícího (komentáře)
*/
@Service
public class TripReactionService {

    // kolik posledních lajkujících se vrací se jménem (zbytek jen jako počet)
    static final int LIKERS_SHOWN = 8;

    private final UserVisitedCountryRepository visitRepository;
    private final UserRepository userRepository;
    private final TripLikeRepository likeRepository;
    private final TripCommentRepository commentRepository;
    private final PeopleMapper people;
    private final AchievementService achievementService;

    public TripReactionService(UserVisitedCountryRepository visitRepository, UserRepository userRepository,
                               TripLikeRepository likeRepository, TripCommentRepository commentRepository,
                               PeopleMapper people, AchievementService achievementService) {
        this.visitRepository = visitRepository;
        this.userRepository = userRepository;
        this.likeRepository = likeRepository;
        this.commentRepository = commentRepository;
        this.people = people;
        this.achievementService = achievementService;
    }

    @Transactional(readOnly = true)
    public TripReactionsDto getReactions(String email, Long tripId) {
        User me = findUser(email);
        return summary(me, findVisibleTrip(me, tripId), List.of());
    }

    @Transactional
    public TripReactionsDto like(String email, Long tripId) {
        User me = findUser(email);
        UserVisitedCountry trip = findVisibleTrip(me, tripId);
        if (isOwner(me, trip)) {
            throw new IllegalArgumentException("You cannot like your own trip");
        }
        if (likeRepository.findByVisitIdAndUserId(trip.getId(), me.getId()).isEmpty()) {
            likeRepository.save(new TripLike(trip, me));
            likeRepository.flush();
            achievementService.syncAchievements(trip.getUser());
        }
        return summary(me, trip, List.of());
    }

    @Transactional
    public TripReactionsDto unlike(String email, Long tripId) {
        User me = findUser(email);
        UserVisitedCountry trip = findVisibleTrip(me, tripId);
        likeRepository.findByVisitIdAndUserId(trip.getId(), me.getId()).ifPresent(like -> {
            likeRepository.delete(like);
            likeRepository.flush();
            achievementService.syncAchievements(trip.getUser());
        });
        return summary(me, trip, List.of());
    }

    @Transactional
    public TripReactionsDto comment(String email, Long tripId, String text) {
        User me = findUser(email);
        UserVisitedCountry trip = findVisibleTrip(me, tripId);
        commentRepository.save(new TripComment(trip, me, text.strip()));
        commentRepository.flush();
        List<AchievementDto> unlocked = achievementService.syncAchievements(me);
        return summary(me, trip, unlocked);
    }

    @Transactional
    public TripReactionsDto editComment(String email, Long tripId, Long commentId, String text) {
        User me = findUser(email);
        UserVisitedCountry trip = findVisibleTrip(me, tripId);
        TripComment comment = commentRepository.findById(commentId)
                .filter(c -> c.getVisit().getId().equals(trip.getId()))
                .orElseThrow(() -> new NotFoundException("Comment not found"));
        if (!comment.getUser().getId().equals(me.getId())) {
            throw new ForbiddenException("You can only edit your own comments");
        }
        comment.edit(text.strip());
        commentRepository.flush();
        return summary(me, trip, List.of());
    }

    @Transactional
    public TripReactionsDto deleteComment(String email, Long tripId, Long commentId) {
        User me = findUser(email);
        UserVisitedCountry trip = findVisibleTrip(me, tripId);
        TripComment comment = commentRepository.findById(commentId)
                .filter(c -> c.getVisit().getId().equals(trip.getId()))
                .orElseThrow(() -> new NotFoundException("Comment not found"));
        if (!canDelete(me, trip, comment)) {
            throw new ForbiddenException("You cannot delete this comment");
        }
        User author = comment.getUser();
        commentRepository.delete(comment);
        commentRepository.flush();
        achievementService.syncAchievements(author);
        return summary(me, trip, List.of());
    }

    private TripReactionsDto summary(User me, UserVisitedCountry trip, List<AchievementDto> unlocked) {
        // reakce zablokovaných účtů a uživatelů zablokovaných vůči přihlášenému se nezobrazují
        Set<Long> hidden = people.hiddenFrom(me);
        List<TripLike> likes = likeRepository.findByVisitIdNewestFirst(trip.getId()).stream()
                .filter(l -> !l.getUser().isBlocked() && !hidden.contains(l.getUser().getId())).toList();
        List<TripComment> comments = commentRepository.findByVisitIdOldestFirst(trip.getId()).stream()
                .filter(c -> !c.getUser().isBlocked() && !hidden.contains(c.getUser().getId())).toList();

        // osoby jedním převodem (vztahy a nastavení soukromí se načtou jednou)
        Set<User> users = new LinkedHashSet<>();
        likes.stream().limit(LIKERS_SHOWN).forEach(l -> users.add(l.getUser()));
        comments.forEach(c -> users.add(c.getUser()));
        List<User> userList = new ArrayList<>(users);
        Map<Long, PersonDto> persons = people.toPeople(me, userList).stream()
                .collect(Collectors.toMap(PersonDto::id, Function.identity()));

        return new TripReactionsDto(
                likes.size(),
                likes.stream().anyMatch(l -> l.getUser().getId().equals(me.getId())),
                isOwner(me, trip),
                likes.stream().limit(LIKERS_SHOWN).map(l -> persons.get(l.getUser().getId())).toList(),
                comments.stream().map(c -> new TripReactionsDto.Comment(c.getId(), persons.get(c.getUser().getId()),
                        c.getText(), c.getCreatedAt(), canDelete(me, trip, c),
                        c.getUser().getId().equals(me.getId()), c.getEditedAt() != null)).toList(),
                unlocked);
    }

    private boolean canDelete(User me, UserVisitedCountry trip, TripComment comment) {
        return comment.getUser().getId().equals(me.getId()) || isOwner(me, trip) || "ROLE_ADMIN".equals(me.getRole());
    }

    private static boolean isOwner(User me, UserVisitedCountry trip) {
        return trip.getUser().getId().equals(me.getId());
    }

    // cesta, kterou přihlášený uživatel smí vidět (vlastní, nebo podle soukromí vlastníka)
    private UserVisitedCountry findVisibleTrip(User me, Long tripId) {
        UserVisitedCountry trip = visitRepository.findById(tripId)
                .orElseThrow(() -> new NotFoundException("Trip not found"));
        User owner = trip.getUser();
        if (owner.isBlocked() || (!isOwner(me, trip) && !people.canView(me, owner))) {
            throw new ForbiddenException("You cannot see this trip");
        }
        return trip;
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
