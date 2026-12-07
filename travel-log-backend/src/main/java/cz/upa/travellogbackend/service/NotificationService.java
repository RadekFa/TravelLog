package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.NotificationDto;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.CommentLike;
import cz.upa.travellogbackend.model.Follow;
import cz.upa.travellogbackend.model.FollowStatus;
import cz.upa.travellogbackend.model.TripComment;
import cz.upa.travellogbackend.model.TripLike;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.model.ContentReport;
import cz.upa.travellogbackend.repository.CommentLikeRepository;
import cz.upa.travellogbackend.repository.ContentReportRepository;
import cz.upa.travellogbackend.repository.TripCompanionRepository;
import cz.upa.travellogbackend.model.TripCompanion;
import cz.upa.travellogbackend.repository.FollowRepository;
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
    private final FollowRepository followRepository;
    private final PeopleMapper people;
    private final ContentReportRepository reportRepository;
    private final TripCompanionRepository companionRepository;
    private final cz.upa.travellogbackend.repository.CommentMentionRepository mentionRepository;
    private final MentionService mentionService;

    public NotificationService(UserRepository userRepository, TripLikeRepository likeRepository,
                               TripCommentRepository commentRepository, CommentLikeRepository commentLikeRepository,
                               FollowRepository followRepository, PeopleMapper people,
                               ContentReportRepository reportRepository, TripCompanionRepository companionRepository,
                               cz.upa.travellogbackend.repository.CommentMentionRepository mentionRepository,
                               MentionService mentionService) {
        this.userRepository = userRepository;
        this.likeRepository = likeRepository;
        this.commentRepository = commentRepository;
        this.commentLikeRepository = commentLikeRepository;
        this.followRepository = followRepository;
        this.people = people;
        this.reportRepository = reportRepository;
        this.companionRepository = companionRepository;
        this.mentionRepository = mentionRepository;
        this.mentionService = mentionService;
    }

    // jedna událost před převodem na DTO (osoby se převádějí najednou)
    // actor je null u upozornění od moderátora (jméno administrátora se uživateli neukazuje)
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
        // žádosti o sledování mého soukromého účtu
        for (Follow request : followRepository.findFollowersOf(me.getId(), FollowStatus.REQUESTED)) {
            events.add(new Event(NotificationDto.Type.FOLLOW_REQUEST, request.getFollower(), request.getCreatedAt(), null, null, null, null));
        }
        // kdo mě začal sledovat (veřejný účet); schválené žádosti už upozornění měly jako žádost
        for (Follow follow : followRepository.findFollowersOf(me.getId(), FollowStatus.APPROVED)) {
            if (follow.wasRequested()) continue;
            events.add(new Event(NotificationDto.Type.NEW_FOLLOWER, follow.getFollower(), follow.getCreatedAt(), null, null, null, null));
        }
        // moje žádost o sledování byla schválena
        for (Follow follow : followRepository.findFollowingOf(me.getId(), FollowStatus.APPROVED)) {
            if (!follow.wasRequested()) continue;
            events.add(new Event(NotificationDto.Type.FOLLOW_ACCEPTED, follow.getFollowed(), follow.getApprovedAt(), null, null, null, null));
        }

        // označení v komentáři; u mé cesty nebo u odpovědi mně už přijde upozornění na komentář či odpověď
        for (cz.upa.travellogbackend.model.CommentMention mention : mentionRepository.findMentionsOf(me.getId(), page)) {
            TripComment comment = mention.getComment();
            boolean myTrip = comment.getVisit().getUser().getId().equals(me.getId());
            boolean replyToMe = comment.getReplyTo() != null && comment.getReplyTo().getId().equals(me.getId());
            if (myTrip || replyToMe || comment.getUser().getId().equals(me.getId())) continue;
            // kdo cestu nesmí vidět, upozornění dostane bez textu komentáře a bez země (nic ze soukromé cesty neprozradí);
            // po otevření uvidí, že profil nesleduje
            boolean canSee = mentionService.canSee(me, comment.getVisit());
            events.add(new Event(NotificationDto.Type.COMMENT_MENTION, comment.getUser(), mention.getCreatedAt(),
                    comment.getVisit().getId(), canSee ? comment.getVisit().getCountry().getIsoCode() : null,
                    canSee ? comment.getText() : null, null));
        }
        // někdo mě označil jako spolucestujícího
        for (TripCompanion tag : companionRepository.findTaggedOf(me.getId(), page)) {
            events.add(new Event(NotificationDto.Type.TRIP_COMPANION, tag.getVisit().getUser(), tag.getCreatedAt(),
                    tag.getVisit().getId(), tag.getVisit().getCountry().getIsoCode(), null, null));
        }
        // obsah, který moderátor po nahlášení odebral (u stejného obsahu jedno upozornění)
        Set<String> moderated = new java.util.HashSet<>();
        for (ContentReport report : reportRepository.findRemovedOf(me.getId(), page)) {
            if (!moderated.add(report.getTargetType() + "-" + report.getTargetId())) continue;
            UserVisitedCountry trip = report.getTrip();
            NotificationDto.Type type = switch (report.getTargetType()) {
                case COMMENT -> NotificationDto.Type.MODERATION_COMMENT;
                case TRIP -> NotificationDto.Type.MODERATION_NOTE;
                case MESSAGE -> NotificationDto.Type.MODERATION_MESSAGE;
            };
            events.add(new Event(type, null, report.getResolvedAt(), trip == null ? null : trip.getId(),
                    trip == null ? null : trip.getCountry().getIsoCode(), null, null));
        }

        List<Event> visible = events.stream()
                .filter(e -> e.actor() == null || (!e.actor().isBlocked() && !hidden.contains(e.actor().getId())))
                .sorted(Comparator.comparing(Event::date).reversed())
                .limit(LIMIT)
                .toList();
        if (visible.isEmpty()) {
            return new NotificationDto.Overview(0, List.of());
        }

        Set<User> actors = new LinkedHashSet<>();
        visible.stream().filter(e -> e.actor() != null).forEach(e -> actors.add(e.actor()));
        Map<Long, PersonDto> persons = actors.isEmpty() ? Map.of() : people.toPeople(me, new ArrayList<>(actors)).stream()
                .collect(Collectors.toMap(PersonDto::id, Function.identity()));
        LocalDateTime seenAt = me.getNotificationsSeenAt();

        List<NotificationDto> items = visible.stream()
                .map(e -> new NotificationDto(e.type(), e.actor() == null ? null : persons.get(e.actor().getId()), e.date(), e.tripId(), e.countryCode(),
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
