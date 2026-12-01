package cz.upa.travellogbackend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import java.time.LocalDateTime;

/*
spojovací entita realizující vazbu mezi uživatelem a úspěchem
zaznamenává přesný okamžik získání konkrétní trofeje
záznam vzniká při splnění podmínky a zaniká, pokud ji uživatel přestane splňovat
*/
@Entity
@Table(name = "user_achievements")
public class UserAchievement {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id")
    @JsonIgnore
    private User user;

    @ManyToOne(optional = false)
    @JoinColumn(name = "achievement_code")
    private Achievement achievement;

    @Column(name = "earned_at", nullable = false)
    private LocalDateTime earnedAt = LocalDateTime.now();

    // sdílení do přehledu Aktivita (null = úspěch vidí jen jeho majitel)
    @Column(name = "shared_at")
    private LocalDateTime sharedAt;

    @Column(name = "share_note", length = 280)
    private String shareNote;

    public UserAchievement() {}

    public UserAchievement(User user, Achievement achievement) {
        this.user = user;
        this.achievement = achievement;
    }

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Achievement getAchievement() { return achievement; }
    public void setAchievement(Achievement achievement) { this.achievement = achievement; }
    public LocalDateTime getEarnedAt() { return earnedAt; }
    public void setEarnedAt(LocalDateTime earnedAt) { this.earnedAt = earnedAt; }
    public LocalDateTime getSharedAt() { return sharedAt; }
    public String getShareNote() { return shareNote; }

    // sdílení úspěchu; při úpravě popisku zůstává původní čas sdílení
    public void share(String note) {
        if (sharedAt == null) sharedAt = LocalDateTime.now();
        shareNote = note;
    }

    public void unshare() {
        sharedAt = null;
        shareNote = null;
    }
}
