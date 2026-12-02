package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.AdminDtos;
import cz.upa.travellogbackend.dto.PageResponse;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.*;
import cz.upa.travellogbackend.repository.FollowRepository;
import cz.upa.travellogbackend.repository.*;
import cz.upa.travellogbackend.storage.FileStorageService;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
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
    private static final int MAX_ACTIVITY_DAYS = 90;
    private static final Set<String> USER_FILTERS = Set.of("all", "blocked", "admins");

    private final UserRepository userRepository;
    private final UserVisitedCountryRepository visitRepository;
    private final TripPhotoRepository photoRepository;
    private final PlannedRouteRepository routeRepository;
    private final FollowRepository followRepository;
    private final AdminActionRepository actionRepository;
    private final LoginEventRepository loginRepository;
    private final UserService userService;
    private final AchievementService achievementService;
    private final FileStorageService storage;
    private final FileUrlSigner signer;

    public AdminService(UserRepository userRepository, UserVisitedCountryRepository visitRepository,
                        TripPhotoRepository photoRepository, PlannedRouteRepository routeRepository,
                        FollowRepository followRepository, AdminActionRepository actionRepository,
                        LoginEventRepository loginRepository, UserService userService,
                        AchievementService achievementService, FileStorageService storage, FileUrlSigner signer) {
        this.userRepository = userRepository;
        this.visitRepository = visitRepository;
        this.photoRepository = photoRepository;
        this.routeRepository = routeRepository;
        this.followRepository = followRepository;
        this.actionRepository = actionRepository;
        this.loginRepository = loginRepository;
        this.userService = userService;
        this.achievementService = achievementService;
        this.storage = storage;
        this.signer = signer;
    }

    @Transactional(readOnly = true)
    public AdminDtos.Overview getOverview() {
        LocalDateTime monthAgo = LocalDateTime.now().minusDays(30);
        LocalDateTime weekAgo = LocalDateTime.now().minusDays(7);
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
                followRepository.countByStatus(cz.upa.travellogbackend.model.FollowStatus.APPROVED),
                userRepository.countByBlockedAtIsNotNull(),
                loginRepository.countActiveUsersSince(weekAgo),
                loginRepository.countFailedSince(weekAgo),
                topCountries);
    }

    // aktivita po dnech za posledních N dní (dny bez aktivity mají nuly)
    @Transactional(readOnly = true)
    public List<AdminDtos.DailyActivity> getActivity(int days) {
        int span = Math.min(Math.max(days, 1), MAX_ACTIVITY_DAYS);
        LocalDate today = LocalDate.now();
        LocalDate first = today.minusDays(span - 1L);
        LocalDateTime since = first.atStartOfDay();
        Map<LocalDate, Long> logins = byDate(loginRepository.countDailyActiveUsers(since));
        Map<LocalDate, Long> trips = byDate(visitRepository.countDailyNewTrips(since));
        Map<LocalDate, Long> registrations = byDate(userRepository.countDailyRegistrations(since));
        List<AdminDtos.DailyActivity> result = new ArrayList<>();
        for (LocalDate day = first; day.compareTo(today) <= 0; day = day.plusDays(1)) {
            result.add(new AdminDtos.DailyActivity(day, logins.getOrDefault(day, 0L), trips.getOrDefault(day, 0L),
                    registrations.getOrDefault(day, 0L)));
        }
        return result;
    }

    // seznam uživatelů s počtem cest a posledním přihlášením
    @Transactional(readOnly = true)
    public PageResponse<AdminDtos.UserRow> getUsers(String query, String status, int page, int size) {
        String normalizedStatus = USER_FILTERS.contains(status) ? status : "all";
        Page<User> users = userRepository.adminSearch(query == null ? "" : query.strip(), normalizedStatus, pageRequest(page, size));
        List<Long> ids = users.getContent().stream().map(User::getId).toList();
        Map<Long, long[]> summaries = new HashMap<>();
        Map<Long, LocalDateTime> lastLogins = new HashMap<>();
        if (!ids.isEmpty()) {
            for (Object[] row : visitRepository.summarizeByUserIds(ids)) {
                summaries.put((Long) row[0], new long[]{(Long) row[1], (Long) row[3]});
            }
            for (Object[] row : loginRepository.findLastLogins(ids)) {
                lastLogins.put((Long) row[0], (LocalDateTime) row[1]);
            }
        }
        return PageResponse.of(users, u -> {
            long[] summary = summaries.getOrDefault(u.getId(), new long[2]);
            return new AdminDtos.UserRow(u.getId(), u.getUsername(), u.getFullName(), u.getEmail(), u.getRole(),
                    u.getCreatedAt(), u.getBlockedAt(), lastLogins.get(u.getId()), summary[0], summary[1]);
        });
    }

    // historie přihlášení všech uživatelů nebo jednoho uživatele
    @Transactional(readOnly = true)
    public PageResponse<AdminDtos.LoginEntry> getLogins(Long userId, boolean failedOnly, int page, int size) {
        return PageResponse.of(loginRepository.search(userId, failedOnly, pageRequest(page, size)), e -> new AdminDtos.LoginEntry(
                e.getId(), owner(e.getUser()), e.getOutcome().name(), e.getIpAddress(), e.getUserAgent(), e.getCreatedAt()));
    }

    // zablokovaný uživatel se nepřihlásí a ostatním se nezobrazuje; administrátora je nutné nejdřív odebrat z role
    @Transactional
    public void blockUser(String adminEmail, Long userId) {
        User target = findTarget(adminEmail, userId);
        if ("ROLE_ADMIN".equals(target.getRole())) {
            throw new IllegalArgumentException("Administrators cannot be blocked, remove the role first");
        }
        if (target.isBlocked()) return;
        target.setBlockedAt(LocalDateTime.now());
        audit(adminEmail, AdminAction.Type.BLOCK_USER, AdminAction.TargetType.USER, userId, target.getUsername());
    }

    @Transactional
    public void unblockUser(String adminEmail, Long userId) {
        User target = findTarget(adminEmail, userId);
        if (!target.isBlocked()) return;
        target.setBlockedAt(null);
        audit(adminEmail, AdminAction.Type.UNBLOCK_USER, AdminAction.TargetType.USER, userId, target.getUsername());
    }

    @Transactional(readOnly = true)
    public PageResponse<AdminDtos.ModerationPhoto> getRecentPhotos(int page, int size) {
        return PageResponse.of(photoRepository.findRecent(pageRequest(page, size)), photo -> new AdminDtos.ModerationPhoto(
                photo.getId(), signer.signedUrl(photo.getFilePath()), photo.getCaption(), photo.getCreatedAt(),
                photo.getVisit().getId(), photo.getVisit().getCountry().getIsoCode(), owner(photo.getVisit().getUser()),
                photo.isVideo()));
    }

    @Transactional
    public void deletePhoto(String adminEmail, Long photoId) {
        TripPhoto photo = photoRepository.findById(photoId)
                .orElseThrow(() -> new NotFoundException("Photo not found"));
        UserVisitedCountry visit = photo.getVisit();
        visit.getPhotos().remove(photo);
        storage.deleteAfterCommit(photo.getFilePath());
        photoRepository.flush();
        achievementService.syncAchievements(visit.getUser()); // smazaná fotka může vzít úspěch za počet fotek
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
            throw new IllegalArgumentException("Administrators cannot delete, block or demote themselves");
        }
        return target;
    }

    void audit(String adminEmail, AdminAction.Type type, AdminAction.TargetType targetType, Long targetId, String details) {
        User admin = userRepository.findByEmail(adminEmail)
                .orElseThrow(() -> new NotFoundException("User not found"));
        actionRepository.save(new AdminAction(admin, type, targetType, targetId, details));
        logger.info("ADMIN {}: {} {} #{} ({})", admin.getUsername(), type, targetType, targetId, details);
    }

    private static Map<LocalDate, Long> byDate(List<Object[]> rows) {
        Map<LocalDate, Long> result = new HashMap<>();
        for (Object[] row : rows) result.put((LocalDate) row[0], (Long) row[1]);
        return result;
    }

    private static AdminDtos.Owner owner(User user) {
        return new AdminDtos.Owner(user.getId(), user.getUsername());
    }

    private static PageRequest pageRequest(int page, int size) {
        return PageRequest.of(Math.max(page, 0), Math.min(Math.max(size, 1), MAX_PAGE_SIZE));
    }
}
