package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
konverzace soukromých zpráv: dva lidé (DIRECT) nebo skupina přátel (GROUP)
u osobní konverzace hlídá directKey, aby mezi dvěma lidmi vznikla jen jedna
*/
@Entity
@Table(name = "conversations")
public class Conversation {

    public enum Type { DIRECT, GROUP }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Type type;

    // název skupiny (osobní konverzace název nemá – ukazuje se jméno druhého)
    @Column(length = 60)
    private String name;

    @Column(name = "direct_key", length = 41, unique = true)
    private String directKey;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "last_message_at")
    private LocalDateTime lastMessageAt;

    protected Conversation() {}

    public static Conversation direct(User a, User b) {
        Conversation conversation = new Conversation();
        conversation.type = Type.DIRECT;
        conversation.directKey = directKey(a.getId(), b.getId());
        conversation.createdBy = a;
        return conversation;
    }

    public static Conversation group(User creator, String name) {
        Conversation conversation = new Conversation();
        conversation.type = Type.GROUP;
        conversation.name = name;
        conversation.createdBy = creator;
        return conversation;
    }

    public static String directKey(Long a, Long b) {
        return Math.min(a, b) + ":" + Math.max(a, b);
    }

    public boolean isGroup() { return type == Type.GROUP; }

    public Long getId() { return id; }
    public Type getType() { return type; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public User getCreatedBy() { return createdBy; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getLastMessageAt() { return lastMessageAt; }
    public void setLastMessageAt(LocalDateTime lastMessageAt) { this.lastMessageAt = lastMessageAt; }
}
