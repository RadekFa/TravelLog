package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;
import java.util.Set;

/*
reakce účastníka na zprávu (každý nejvýš jednu); ukládá se kód, emoji k němu dodává aplikace
*/
@Entity
@Table(name = "message_reactions")
public class MessageReaction {

    public static final Set<String> CODES = Set.of("HEART", "LAUGH", "WOW", "SAD", "LIKE", "FIRE");

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "message_id")
    private Message message;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, length = 10)
    private String reaction;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    protected MessageReaction() {}

    MessageReaction(Message message, User user, String reaction) {
        this.message = message;
        this.user = user;
        this.reaction = reaction;
    }

    public Long getId() { return id; }
    public Message getMessage() { return message; }
    public User getUser() { return user; }
    public String getReaction() { return reaction; }
    void setReaction(String reaction) { this.reaction = reaction; }
}
