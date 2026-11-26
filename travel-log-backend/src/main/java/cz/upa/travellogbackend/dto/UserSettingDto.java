package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.ProfileVisibility;
import cz.upa.travellogbackend.validation.ValidTravelGoal;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;

public class UserSettingDto {

    @ValidTravelGoal
    private int travelGoal;

    @NotNull
    private boolean notificationsEnabled;

    @NotNull
    private boolean darkModeEnabled;

    @NotBlank
    @Pattern(regexp = "cs|en|es|de", message = "Unsupported language")
    private String language;

    // volitelné: bez hodnoty zůstane soukromí profilu beze změny
    private ProfileVisibility profileVisibility;

    public int getTravelGoal() { return travelGoal; }
    public void setTravelGoal(int travelGoal) { this.travelGoal = travelGoal; }
    public boolean isNotificationsEnabled() { return notificationsEnabled; }
    public void setNotificationsEnabled(boolean notificationsEnabled) { this.notificationsEnabled = notificationsEnabled; }
    public boolean isDarkModeEnabled() { return darkModeEnabled; }
    public void setDarkModeEnabled(boolean darkModeEnabled) { this.darkModeEnabled = darkModeEnabled; }
    public String getLanguage() { return language; }
    public void setLanguage(String language) { this.language = language; }
    public ProfileVisibility getProfileVisibility() { return profileVisibility; }
    public void setProfileVisibility(ProfileVisibility profileVisibility) { this.profileVisibility = profileVisibility; }
}