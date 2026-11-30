package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
lajk komentáře u cesty; každý uživatel jednou, vlastní komentář lajkovat nelze
*/
@Entity
@Table(name = "comment_likes")
public class CommentLike {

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

    public CommentLike() {}

    public CommentLike(TripComment comment, User user) {
        this.comment = comment;
        this.user = user;
    }

    public Long getId() { return id; }
    public TripComment getComment() { return comment; }
    public User getUser() { return user; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
