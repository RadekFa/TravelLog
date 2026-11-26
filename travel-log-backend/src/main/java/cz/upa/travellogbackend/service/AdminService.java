package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AdminDtos;
import cz.upa.travellogbackend.dto.PageResponse;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.*;
import cz.upa.travellogbackend.repository.*;
import cz.upa.travellogbackend.storage.FileStorageService;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Set;

/*
servisní vrstva administrace: přehled provozu napříč moduly, moderace obsahu a správa uživatelů
každý zásah administrátora do dat se zapisuje do záznamu akcí (admin_actions)
administrátor nemůže smazat ani změnit roli sám sobě, aby systém nezůstal bez správce
*/
@Service
public class AdminService {

    private static final Logger logger = LoggerFactory.getLogger(AdminService.class);
    private static final Set<String> ROLES = Set.of("ROLE_USER", "ROLE_ADMIN");
    private static final int TOP_COUNTRIES = 10;
    private static final int MAX_PAGE_SIZE = 50;

    private final UserRepository userRepository;
    private final UserVisitedCountryRepository visitRepository;
    private final TripPhotoRepository photoRepository;
    private final PlannedRouteRepository routeRepository;
    private final FriendshipRepository friendshipRepository;
    private final AdminActionRepository actionRepository;
    private final UserService userService;
    private final FileStorageService storage;
    private final FileUrlSigner signer;

    public AdminService(UserRepository userRepository, UserVisitedCountryRepository visitRepository,
                        TripPhotoRepository photoRepository, PlannedRouteRepository routeRepository,
                        FriendshipRepository friendshipRepository, AdminActionRepository actionRepository,
                        UserService userService, FileStorageService storage, FileUrlSigner signer) {
        this.userRepository = userRepository;
        this.visitRepository = visitRepository;
        this.photoRepository = photoRepository;
        this.routeRepository = routeRepository;
        this.friendshipRepository = friendshipRepository;
        this.actionRepository = actionRepository;
        this.userService = userService;
        this.storage = storage;
        this.signer = signer;
    }

    @Transactional(readOnly = true)
    public AdminDtos.Overview getOverview() {
        LocalDateTime monthAgo = LocalDateTime.now().minusDays(30);
        List<AdminDtos.TopCountry> topCountries = visitRepository.findTopCountries(PageRequest.of(0, TOP_COUNTRIES)).stream()
                .map(row -> new AdminDtos.TopCountry((String) row[0], (Long) row[1], (Long) row[2]))
                .toList();
        return new AdminDtos.Overview(
                userRepository.count(),
                userRepository.countByCreatedAtAfter(monthAgo),
                visitRepository.countActiveUsersSince(monthAgo),
                visitRepository.count(),
                photoRepository.count(),
                photoRepository.sumSizeBytes(),
                routeRepository.count(),
                routeRepository.countByCompletedAtIsNotNull(),
                friendshipRepository.countByStatus(FriendshipStatus.ACCEPTED),
                topCountries);
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminDtos.ModerationPhoto> getRecentPhotos(int page, int size) {
        return PageResponse.of(photoRepository.findRecent(pageRequest(page, size)), photo -> new AdminDtos.ModerationPhoto(
                photo.getId(), signer.signedUrl(photo.getFilePath()), photo.getCaption(), photo.getCreatedAt(),
                photo.getVisit().getId(), photo.getVisit().getCountry().getIsoCode(), owner(photo.getVisit().getUser())));
    }

    @Transactional
    public void deletePhoto(String adminEmail, Long photoId) {
        TripPhoto photo = photoRepository.findById(photoId)
                .orElseThrow(() -> new NotFoundException("Photo not found"));
        UserVisitedCountry visit = photo.getVisit();
        visit.getPhotos().remove(photo);
        storage.deleteAfterCommit(photo.getFilePath());
        audit(adminEmail, AdminAction.Type.DELETE_PHOTO, AdminAction.TargetType.PHOTO, photoId,
                visit.getUser().getUsername() + " / " + visit.getCountry().getIsoCode());
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminDtos.ModerationNote> getRecentNotes(int page, int size) {
        return PageResponse.of(visitRepository.findRecentWithNote(pageRequest(page, size)), visit -> new AdminDtos.ModerationNote(
                visit.getId(), visit.getNote(), visit.getCountry().getIsoCode(), visit.getCreatedAt(), owner(visit.getUser())));
    }

    @Transactional
    public void clearNote(String adminEmail, Long tripId) {
        UserVisitedCountry visit = visitRepository.findById(tripId)
                .orElseThrow(() -> new NotFoundException("Trip not found"));
        visit.setNote(null);
        audit(adminEmail, AdminAction.Type.CLEAR_NOTE, AdminAction.TargetType.TRIP, tripId,
                visit.getUser().getUsername() + " / " + visit.getCountry().getIsoCode());
    }

    @Transactional
    public void deleteUser(String adminEmail, Long userId) {
        User target = findTarget(adminEmail, userId);
        String username = target.getUsername();
        userService.deleteUser(userId);
        audit(adminEmail, AdminAction.Type.DELETE_USER, AdminAction.TargetType.USER, userId, username);
    }

    @Transactional
    public void changeRole(String adminEmail, Long userId, String role) {
        if (!ROLES.contains(role)) {
            throw new IllegalArgumentException("Unknown role: " + role);
        }
        User target = findTarget(adminEmail, userId);
        target.setRole(role);
        audit(adminEmail, AdminAction.Type.CHANGE_ROLE, AdminAction.TargetType.USER, userId, target.getUsername() + " -> " + role);
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminDtos.Action> getActions(int page, int size) {
        return PageResponse.of(actionRepository.findAllByOrderByCreatedAtDesc(pageRequest(page, size)), a -> new AdminDtos.Action(
                a.getId(), a.getAdminUsername(), a.getAction().name(), a.getTargetType().name(), a.getTargetId(),
                a.getDetails(), a.getCreatedAt()));
    }

    // cílový uživatel zásahu; administrátor nesmí měnit sám sebe
    private User findTarget(String adminEmail, Long userId) {
        User target = userRepository.findById(userId)
                .orElseThrow(() -> new NotFoundException("User not found"));
        if (target.getEmail().equals(adminEmail)) {
            throw new IllegalArgumentException("Administrators cannot delete or demote themselves");
        }
        return target;
    }

    private void audit(String adminEmail, AdminAction.Type type, AdminAction.TargetType targetType, Long targetId, String details) {
        User admin = userRepository.findByEmail(adminEmail)
                .orElseThrow(() -> new NotFoundException("User not found"));
        actionRepository.save(new AdminAction(admin, type, targetType, targetId, details));
        logger.info("ADMIN {}: {} {} #{} ({})", admin.getUsername(), type, targetType, targetId, details);
    }

    private static AdminDtos.Owner owner(User user) {
        return new AdminDtos.Owner(user.getId(), user.getUsername());
    }

    private static PageRequest pageRequest(int page, int size) {
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE));
    }
}
