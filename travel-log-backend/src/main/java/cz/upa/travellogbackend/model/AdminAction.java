package cz.upa.travellogbackend.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/*
záznam akce administrátora (audit log)
jméno administrátora a popis cíle se ukládají jako text, aby záznam přežil smazání uživatelů
*/
@Entity
@Table(name = "admin_actions")
public class AdminAction {

    // druh akce; text pro zobrazení dohledá frontend podle kódu
    public enum Type { DELETE_USER, CHANGE_ROLE, DELETE_PHOTO, CLEAR_NOTE, BLOCK_USER, UNBLOCK_USER, DELETE_COMMENT, RESOLVE_REPORT, DELETE_MESSAGE }

    public enum TargetType { USER, PHOTO, TRIP, COMMENT, MESSAGE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "admin_id")
    private User admin;

    @Column(name = "admin_username", nullable = false)
    private String adminUsername;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Type action;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_type", nullable = false)
    private TargetType targetType;

    @Column(name = "target_id")
    private Long targetId;

    private String details;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public AdminAction() {}

    public AdminAction(User admin, Type action, TargetType targetType, Long targetId, String details) {
        this.admin = admin;
        this.adminUsername = admin.getUsername();
        this.action = action;
        this.targetType = targetType;
        this.targetId = targetId;
        this.details = details;
    }

    public Long getId() { return id; }
    public String getAdminUsername() { return adminUsername; }
    public Type getAction() { return action; }
    public TargetType getTargetType() { return targetType; }
    public Long getTargetId() { return targetId; }
    public String getDetails() { return details; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
