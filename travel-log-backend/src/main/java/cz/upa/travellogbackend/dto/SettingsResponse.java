package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.ActivityAudience;
import cz.upa.travellogbackend.model.ProfileVisibility;

/**
 nastavení uživatele, jak je vrací API
 profilová fotka je podepsaný odkaz s omezenou platností (null = uživatel fotku nemá)
 */
public record SettingsResponse(
        int travelGoal,
        boolean notificationsEnabled,
        boolean darkModeEnabled,
        String language,
        ProfileVisibility profileVisibility,
        ActivityAudience activityAudience,
        String profilePictureUrl,
        String homeCountry
) {}
