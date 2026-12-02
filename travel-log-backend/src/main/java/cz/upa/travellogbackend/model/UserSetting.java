package cz.upa.travellogbackend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;

@Entity
@Table(name = "user_settings")
public class UserSetting {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @OneToOne
    @JoinColumn(name = "user_id")
    @JsonIgnore
    private User user;

    private boolean notificationsEnabled;
    private boolean darkModeEnabled;
    private int travelGoal;
    private String language;

    // kdo kromě vlastníka vidí profil a cesty
    @Enumerated(EnumType.STRING)
    @Column(name = "profile_visibility", nullable = false)
    private ProfileVisibility profileVisibility = ProfileVisibility.FOLLOWERS;

    // komu se zobrazují nové cesty a úspěchy v přehledu Aktivita
    @Enumerated(EnumType.STRING)
    @Column(name = "activity_audience", nullable = false)
    private ActivityAudience activityAudience = ActivityAudience.FOLLOWERS;

    // cesta k profilové fotce v úložišti souborů (null = bez fotky, zobrazí se iniciály)
    @Column(name = "profile_photo_path")
    private String profilePhotoPath;

    // ISO kód domovské země (null = uživatel ji nezadal)
    @Column(name = "home_country_code", length = 2)
    private String homeCountryCode;

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public boolean isNotificationsEnabled() { return notificationsEnabled; }
    public void setNotificationsEnabled(boolean notificationsEnabled) { this.notificationsEnabled = notificationsEnabled; }
    public int getTravelGoal() { return travelGoal; }
    public void setTravelGoal(int travelGoal) { this.travelGoal = travelGoal; }
    public String getLanguage() { return language; }
    public void setLanguage(String language) { this.language = language; }
    public boolean isDarkModeEnabled() { return darkModeEnabled; }
    public void setDarkModeEnabled(boolean darkModeEnabled) { this.darkModeEnabled = darkModeEnabled; }
    public ProfileVisibility getProfileVisibility() { return profileVisibility; }
    public void setProfileVisibility(ProfileVisibility profileVisibility) { this.profileVisibility = profileVisibility; }
    public ActivityAudience getActivityAudience() { return activityAudience; }
    public void setActivityAudience(ActivityAudience activityAudience) { this.activityAudience = activityAudience; }
    public String getProfilePhotoPath() { return profilePhotoPath; }
    public void setProfilePhotoPath(String profilePhotoPath) { this.profilePhotoPath = profilePhotoPath; }
    public String getHomeCountryCode() { return homeCountryCode; }
    public void setHomeCountryCode(String homeCountryCode) { this.homeCountryCode = homeCountryCode; }
}