package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
účastník konverzace
REQUEST = žádost o zprávu od někoho, kdo není přítel: zprávy vidí, ale odpovědět může až po přijetí
lastReadId = poslední přečtená zpráva (z ní se počítají nepřečtené a „Přečteno“ u odeslané zprávy)
*/
@Entity
@Table(name = "conversation_members")
public class ConversationMember {

    public enum Status { ACTIVE, REQUEST }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "conversation_id")
    private Conversation conversation;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private Status status;

    @Column(name = "joined_at", nullable = false, updatable = false)
    private LocalDateTime joinedAt = LocalDateTime.now();

    @Column(name = "last_read_id")
    private Long lastReadId;

    protected ConversationMember() {}

    public ConversationMember(Conversation conversation, User user, Status status) {
        this.conversation = conversation;
        this.user = user;
        this.status = status;
    }

    public boolean isActive() { return status == Status.ACTIVE; }

    public void accept() { this.status = Status.ACTIVE; }

    // posun přečtení jen dopředu (starší potvrzení z jiného zařízení nic nevrátí)
    public boolean markRead(Long messageId) {
        if (messageId == null || (lastReadId != null && lastReadId >= messageId)) {
            return false;
        }
        lastReadId = messageId;
        return true;
    }

    public Long getId() { return id; }
    public Conversation getConversation() { return conversation; }
    public User getUser() { return user; }
    public Status getStatus() { return status; }
    public LocalDateTime getJoinedAt() { return joinedAt; }
    public Long getLastReadId() { return lastReadId; }
}
