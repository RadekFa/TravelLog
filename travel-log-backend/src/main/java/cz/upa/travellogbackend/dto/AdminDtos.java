package cz.upa.travellogbackend.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 objekty pro přenos dat administrace: přehled provozu, moderace obsahu a záznam akcí
 */
public final class AdminDtos {

    private AdminDtos() {}

    // souhrnné statistiky všech modulů aplikace
    public record Overview(
            long users,
            long newUsersLast30Days,
            long activeUsersLast30Days,
            long trips,
            long photos,
            long photoStorageBytes,
            long routes,
            long completedRoutes,
            long friendships,
            long blockedUsers,
            long activeLoginsLast7Days,
            long failedLoginsLast7Days,
            List<TopCountry> topCountries
    ) {}

    // uživatel v administraci; e-mail vidí jen administrátor
    public record UserRow(Long id, String username, String fullName, String email, String role,
                          LocalDateTime createdAt, LocalDateTime blockedAt, LocalDateTime lastLoginAt,
                          long countries, long trips) {}

    // pokus o přihlášení (historie přihlášení)
    public record LoginEntry(Long id, Owner user, String outcome, String ipAddress, String userAgent, LocalDateTime createdAt) {}

    // aktivita jednoho dne pro graf: aktivní uživatelé (přihlášení), nové cesty a registrace
    public record DailyActivity(LocalDate date, long activeUsers, long newTrips, long registrations) {}

    // stát s počtem cest a počtem různých cestovatelů, kteří ho navštívili
    public record TopCountry(String isoCode, long trips, long travelers) {}

    public record Owner(Long id, String username) {}

    // fotka k moderaci; url je podepsaný odkaz, admin k fotkám přistupuje bez ohledu na soukromí
    public record ModerationPhoto(Long id, String url, String caption, LocalDateTime createdAt,
                                  Long tripId, String countryCode, Owner owner, boolean video) {}

    public record ModerationNote(Long tripId, String note, String countryCode, LocalDateTime createdAt, Owner owner) {}

    public record Action(Long id, String adminUsername, String action, String targetType, Long targetId,
                         String details, LocalDateTime createdAt) {}

    // změna role uživatele
    public record RoleChange(String role) {}
}
