package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AdminDtos;
import cz.upa.travellogbackend.dto.ReportDtos;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.AdminAction;
import cz.upa.travellogbackend.model.ContentReport;
import cz.upa.travellogbackend.model.Message;
import cz.upa.travellogbackend.model.TripComment;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserVisitedCountry;
import cz.upa.travellogbackend.repository.ContentReportRepository;
import cz.upa.travellogbackend.repository.ConversationMemberRepository;
import cz.upa.travellogbackend.repository.MessageRepository;
import cz.upa.travellogbackend.repository.TripCommentRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.repository.UserVisitedCountryRepository;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

/*
nahlášení nevhodného obsahu (cesta – popisek a fotky, komentář, soukromá zpráva) a jeho vyřízení administrátorem
nahlásit jde jen cizí obsah, který uživatel vidí; každý stejný obsah jen jednou
zprávu nahlásí jen účastník konverzace (i příjemce žádosti o zprávu); administrátor uvidí jen ji, ne zbytek konverzace
administrátor obsah ponechá, odebere (smaže komentář / popisek cesty / zprávu) nebo zablokuje autora; vše jde do záznamu akcí
*/
@Service
public class ReportService {

    static final int DETAIL_MAX = 500;
    private static final int RESOLVED_LIMIT = 50;
    private static final int PHOTO_LIMIT = 6;
    private static final int DETAILS_LIMIT = 5;

    private final ContentReportRepository reportRepository;
    private final UserRepository userRepository;
    private final UserVisitedCountryRepository visitRepository;
    private final TripCommentRepository commentRepository;
    private final MessageRepository messageRepository;
    private final ConversationMemberRepository memberRepository;
    private final MessageService messageService;
    private final PeopleMapper people;
    private final AdminService adminService;
    private final AchievementService achievementService;
    private final FileUrlSigner signer;

    public ReportService(ContentReportRepository reportRepository, UserRepository userRepository,
                         UserVisitedCountryRepository visitRepository, TripCommentRepository commentRepository,
                         MessageRepository messageRepository, ConversationMemberRepository memberRepository, MessageService messageService,
                         PeopleMapper people, AdminService adminService, AchievementService achievementService,
                         FileUrlSigner signer) {
        this.reportRepository = reportRepository;
        this.userRepository = userRepository;
        this.visitRepository = visitRepository;
        this.commentRepository = commentRepository;
        this.messageRepository = messageRepository;
        this.memberRepository = memberRepository;
        this.messageService = messageService;
        this.people = people;
        this.adminService = adminService;
        this.achievementService = achievementService;
        this.signer = signer;
    }

    // nahlášení; opakované nahlášení stejného obsahu stejným uživatelem nic nezmění
    @Transactional
    public void report(String email, ReportDtos.ReportRequest request) {
        User me = findUser(email);
        String detail = request.detail() == null || request.detail().isBlank() ? null : request.detail().strip();
        if (detail != null && detail.length() > DETAIL_MAX) {
            throw new IllegalArgumentException("Detail must be at most " + DETAIL_MAX + " characters");
        }
        UserVisitedCountry trip;
        User owner;
        if (request.targetType() == ContentReport.TargetType.MESSAGE) {
            // cizí konverzace se tváří jako neexistující; smazaná zpráva už nemá obsah
            Message message = messageRepository.findById(request.targetId())
                    .filter(m -> memberRepository.findMembership(m.getConversation().getId(), me.getId()).isPresent())
                    .orElseThrow(() -> new NotFoundException("Message not found"));
            if (message.isDeleted()) throw new IllegalArgumentException("Message was deleted");
            trip = null;
            owner = message.getSender();
        } else if (request.targetType() == ContentReport.TargetType.TRIP) {
            trip = visitRepository.findById(request.targetId()).orElseThrow(() -> new NotFoundException("Trip not found"));
            owner = trip.getUser();
        } else {
            TripComment comment = commentRepository.findById(request.targetId())
                    .orElseThrow(() -> new NotFoundException("Comment not found"));
            trip = comment.getVisit();
            owner = comment.getUser();
        }
        if (owner.getId().equals(me.getId())) {
            throw new IllegalArgumentException("You cannot report your own content");
        }
        // nahlásit jde jen to, co uživatel vidí (cesta, u které komentář je, musí být pro něj viditelná)
        if (trip != null) {
            User tripOwner = trip.getUser();
            if (!tripOwner.getId().equals(me.getId()) && (tripOwner.isBlocked() || !people.canView(me, tripOwner))) {
                throw new NotFoundException("Content not found");
            }
        }
        if (reportRepository.existsByReporterIdAndTargetTypeAndTargetId(me.getId(), request.targetType(), request.targetId())) {
            return;
        }
        reportRepository.save(new ContentReport(me, request.targetType(), request.targetId(), trip, owner, request.reason(), detail));
    }

    // fronta administrátora: nevyřízený obsah seřazený podle počtu nahlášení, nebo nedávno vyřízený
    @Transactional(readOnly = true)
    public List<ReportDtos.ReportedItem> list(boolean resolved) {
        List<ContentReport> reports = resolved ? reportRepository.findResolved(PageRequest.of(0, RESOLVED_LIMIT)) : reportRepository.findOpen();
        Map<String, List<ContentReport>> byTarget = reports.stream()
                .collect(Collectors.groupingBy(r -> r.getTargetType() + "-" + r.getTargetId(), LinkedHashMap::new, Collectors.toList()));
        Comparator<ReportDtos.ReportedItem> order = resolved
                ? Comparator.comparing(ReportDtos.ReportedItem::resolvedAt).reversed()
                : Comparator.comparingLong(ReportDtos.ReportedItem::reports).reversed()
                        .thenComparing(ReportDtos.ReportedItem::lastReportedAt, Comparator.reverseOrder());
        return byTarget.values().stream().map(this::toItem).sorted(order).toList();
    }

    // počet obsahu čekajícího na vyřízení (ne počet jednotlivých nahlášení)
    @Transactional(readOnly = true)
    public long countOpen() {
        return reportRepository.findOpen().stream().map(r -> r.getTargetType() + "-" + r.getTargetId()).distinct().count();
    }

    @Transactional
    public void resolve(String adminEmail, ContentReport.TargetType targetType, Long targetId, ReportDtos.Action action) {
        List<ContentReport> open = reportRepository.findByTargetTypeAndTargetIdAndResolvedAtIsNull(targetType, targetId);
        if (open.isEmpty()) throw new NotFoundException("No open report for this content");
        User admin = findUser(adminEmail);
        ContentReport first = open.get(0);
        User owner = first.getOwner();
        ContentReport.Resolution resolution = switch (action) {
            case KEEP -> ContentReport.Resolution.KEPT;
            case REMOVE -> {
                removeContent(adminEmail, first);
                yield ContentReport.Resolution.REMOVED;
            }
            case BLOCK_USER -> {
                adminService.blockUser(adminEmail, owner.getId());
                yield ContentReport.Resolution.BLOCKED;
            }
        };
        LocalDateTime now = LocalDateTime.now();
        open.forEach(r -> r.resolve(resolution, admin, now));
        adminService.audit(adminEmail, AdminAction.Type.RESOLVE_REPORT,
                switch (targetType) {
                    case TRIP -> AdminAction.TargetType.TRIP;
                    case COMMENT -> AdminAction.TargetType.COMMENT;
                    case MESSAGE -> AdminAction.TargetType.MESSAGE;
                },
                targetId, owner.getUsername() + ": " + resolution + " (" + open.size() + "×)");
    }

    // odebrání obsahu: komentář se smaže (i s odpověďmi), zpráva zmizí u všech účastníků,
    // u cesty se smaže popisek (fotky moderátor maže jednotlivě)
    private void removeContent(String adminEmail, ContentReport report) {
        if (report.getTargetType() == ContentReport.TargetType.MESSAGE) {
            // do záznamu akcí jen autor, obsah soukromé zprávy ne
            if (messageService.removeReported(report.getTargetId())) {
                adminService.audit(adminEmail, AdminAction.Type.DELETE_MESSAGE, AdminAction.TargetType.MESSAGE, report.getTargetId(),
                        report.getOwner().getUsername());
            }
        } else if (report.getTargetType() == ContentReport.TargetType.COMMENT) {
            TripComment comment = commentRepository.findById(report.getTargetId()).orElse(null);
            if (comment == null) return;
            User author = comment.getUser();
            commentRepository.delete(comment);
            commentRepository.flush();
            achievementService.syncAchievements(author);
            adminService.audit(adminEmail, AdminAction.Type.DELETE_COMMENT, AdminAction.TargetType.COMMENT, report.getTargetId(),
                    author.getUsername() + " / " + report.getTrip().getCountry().getIsoCode());
        } else if (report.getTrip().getNote() != null) {
            adminService.clearNote(adminEmail, report.getTargetId());
        }
    }

    private ReportDtos.ReportedItem toItem(List<ContentReport> reports) {
        ContentReport first = reports.get(0);
        UserVisitedCountry trip = first.getTrip();
        boolean exists;
        String text;
        List<ReportDtos.Photo> photos = List.of();
        if (first.getTargetType() == ContentReport.TargetType.MESSAGE) {
            Optional<Message> message = messageRepository.findById(first.getTargetId()).filter(m -> !m.isDeleted());
            exists = message.isPresent();
            text = message.map(Message::getBody).orElse(null);
            photos = message.map(m -> m.getImages().stream()
                    .map(i -> new ReportDtos.Photo(i.getId(), signer.signedUrl(i.getImagePath()), false)).toList())
                    .orElse(List.of());
        } else if (first.getTargetType() == ContentReport.TargetType.COMMENT) {
            Optional<TripComment> comment = commentRepository.findById(first.getTargetId());
            exists = comment.isPresent();
            text = comment.map(TripComment::getText).orElse(null);
        } else {
            exists = true;
            text = trip.getNote();
            photos = trip.getPhotos().stream().limit(PHOTO_LIMIT)
                    .map(p -> new ReportDtos.Photo(p.getId(), signer.signedUrl(p.getFilePath()), p.isVideo()))
                    .toList();
        }
        Map<String, Long> reasons = reports.stream()
                .collect(Collectors.groupingBy(r -> r.getReason().name(), TreeMap::new, Collectors.counting()));
        List<String> details = reports.stream().map(ContentReport::getDetail).filter(Objects::nonNull).limit(DETAILS_LIMIT).toList();
        LocalDateTime firstAt = reports.stream().map(ContentReport::getCreatedAt).min(Comparator.naturalOrder()).orElseThrow();
        LocalDateTime lastAt = reports.stream().map(ContentReport::getCreatedAt).max(Comparator.naturalOrder()).orElseThrow();
        User owner = first.getOwner();
        return new ReportDtos.ReportedItem(first.getTargetType(), first.getTargetId(),
                trip == null ? null : trip.getId(), trip == null ? null : trip.getCountry().getIsoCode(),
                new AdminDtos.Owner(owner.getId(), owner.getUsername()), owner.isBlocked(),
                !owner.isBlocked() && !"ROLE_ADMIN".equals(owner.getRole()), exists, text, photos,
                reports.size(), reasons, details, firstAt, lastAt, first.getResolution(), first.getResolvedAt(),
                first.getResolvedBy() == null ? null : first.getResolvedBy().getUsername());
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
