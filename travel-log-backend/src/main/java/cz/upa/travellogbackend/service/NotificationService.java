package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.NotificationDto;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.CommentLike;
import cz.upa.travellogbackend.model.Friendship;
import cz.upa.travellogbackend.model.FriendshipStatus;
import cz.upa.travellogbackend.model.TripComment;
import cz.upa.travellogbackend.model.TripLike;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.repository.CommentLikeRepository;
import cz.upa.travellogbackend.repository.FriendshipRepository;
import cz.upa.travellogbackend.repository.TripCommentRepository;
import cz.upa.travellogbackend.repository.TripLikeRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashSet;
import java.util.List;
import java.util.Map;
import java.util.Set;
import java.util.function.Function;
import java.util.stream.Collectors;

/*
upozornění přihlášeného uživatele: reakce na jeho cesty a komentáře a události přátelství
skládají se z existujících dat (lajky, komentáře, žádosti), v DB se ukládá jen čas posledního přečtení
reakce zablokovaných účtů a uživatelů zablokovaných vůči přihlášenému se neukazují
*/
@Service
public class NotificationService {

    static final int LIMIT = 40;

    private final UserRepository userRepository;
    private final TripLikeRepository likeRepository;
    private final TripCommentRepository commentRepository;
    private final CommentLikeRepository commentLikeRepository;
    private final FriendshipRepository friendshipRepository;
    private final PeopleMapper people;

    public NotificationService(UserRepository userRepository, TripLikeRepository likeRepository,
                               TripCommentRepository commentRepository, CommentLikeRepository commentLikeRepository,
                               FriendshipRepository friendshipRepository, PeopleMapper people) {
        this.userRepository = userRepository;
        this.likeRepository = likeRepository;
        this.commentRepository = commentRepository;
        this.commentLikeRepository = commentLikeRepository;
        this.friendshipRepository = friendshipRepository;
        this.people = people;
    }

    // jedna událost před převodem na DTO (osoby se převádějí najednou)
    private record Event(NotificationDto.Type type, User actor, LocalDateTime date, Long tripId, String countryCode,
                         String text, Long requestId) {}

    @Transactional(readOnly = true)
    public NotificationDto.Overview getNotifications(String email) {
        User me = findUser(email);
        Set<Long> hidden = people.hiddenFrom(me);
        PageRequest page = PageRequest.of(0, LIMIT);
        List<Event> events = new ArrayList<>();

        for (TripLike like : likeRepository.findRecentOnTripsOf(me.getId(), page)) {
            events.add(new Event(NotificationDto.Type.TRIP_LIKE, like.getUser(), like.getCreatedAt(),
                    like.getVisit().getId(), like.getVisit().getCountry().getIsoCode(), null, null));
        }
        // odpověď na můj komentář je jedno upozornění, i když je zároveň komentářem u mé cesty
        for (TripComment comment : commentRepository.findRecentOnTripsOf(me.getId(), page)) {
            boolean replyToMe = comment.getReplyTo() != null && comment.getReplyTo().getId().equals(me.getId());
            if (replyToMe) continue;
            events.add(new Event(NotificationDto.Type.TRIP_COMMENT, comment.getUser(), comment.getCreatedAt(),
                    comment.getVisit().getId(), comment.getVisit().getCountry().getIsoCode(), comment.getText(), null));
        }
        for (TripComment reply : commentRepository.findRecentRepliesTo(me.getId(), page)) {
            events.add(new Event(NotificationDto.Type.COMMENT_REPLY, reply.getUser(), reply.getCreatedAt(),
                    reply.getVisit().getId(), reply.getVisit().getCountry().getIsoCode(), reply.getText(), null));
        }
        for (CommentLike like : commentLikeRepository.findRecentOnCommentsOf(me.getId(), page)) {
            TripComment comment = like.getComment();
            events.add(new Event(NotificationDto.Type.COMMENT_LIKE, like.getUser(), like.getCreatedAt(),
                    comment.getVisit().getId(), comment.getVisit().getCountry().getIsoCode(), comment.getText(), null));
        }
        for (Friendship request : friendshipRepository.findByAddresseeIdAndStatusOrderByCreatedAtDesc(me.getId(), FriendshipStatus.PENDING)) {
            events.add(new Event(NotificationDto.Type.FRIEND_REQUEST, request.getRequester(), request.getCreatedAt(),
                    null, null, null, request.getId()));
        }
        for (Friendship accepted : friendshipRepository.findByRequesterIdAndStatusOrderByCreatedAtDesc(me.getId(), FriendshipStatus.ACCEPTED)) {
            if (accepted.getAcceptedAt() == null) continue;
            events.add(new Event(NotificationDto.Type.FRIEND_ACCEPTED, accepted.getAddressee(), accepted.getAcceptedAt(),
                    null, null, null, null));
        }

        List<Event> visible = events.stream()
                .filter(e -> !e.actor().isBlocked() && !hidden.contains(e.actor().getId()))
                .sorted(Comparator.comparing(Event::date).reversed())
                .limit(LIMIT)
                .toList();
        if (visible.isEmpty()) {
            return new NotificationDto.Overview(0, List.of());
        }

        Set<User> actors = new LinkedHashSet<>();
        visible.forEach(e -> actors.add(e.actor()));
        Map<Long, PersonDto> persons = people.toPeople(me, new ArrayList<>(actors)).stream()
                .collect(Collectors.toMap(PersonDto::id, Function.identity()));
        LocalDateTime seenAt = me.getNotificationsSeenAt();

        List<NotificationDto> items = visible.stream()
                .map(e -> new NotificationDto(e.type(), persons.get(e.actor().getId()), e.date(), e.tripId(), e.countryCode(),
                        e.text(), e.requestId(), seenAt == null || e.date().isAfter(seenAt)))
                .toList();
        return new NotificationDto.Overview(items.stream().filter(NotificationDto::unread).count(), items);
    }

    // otevření upozornění: vše dosavadní je přečtené
    @Transactional
    public void markSeen(String email) {
        findUser(email).setNotificationsSeenAt(LocalDateTime.now());
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
