package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
označení uživatele (@jméno) v komentáři
*/
@Entity
@Table(name = "comment_mentions")
public class CommentMention {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "comment_id")
    private TripComment comment;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public CommentMention() {}

    public CommentMention(TripComment comment, User user) {
        this.comment = comment;
        this.user = user;
    }

    public Long getId() { return id; }
    public TripComment getComment() { return comment; }
    public User getUser() { return user; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
