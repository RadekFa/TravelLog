package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
komentář u cesty; psát může vlastník cesty i každý, kdo smí cestu vidět
upravit ho může jen autor, smazat autor, vlastník cesty a administrátor
*/
@Entity
@Table(name = "trip_comments")
public class TripComment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visit_id")
    private UserVisitedCountry visit;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, length = 500)
    private String text;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    // komentář, na který tento odpovídá (null = komentář nejvyšší úrovně); vlákno má jen jednu úroveň
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "parent_id")
    private TripComment parent;

    // komu odpověď míří (autor komentáře nebo odpovědi, na kterou uživatel odpověděl)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "reply_to_user_id")
    private User replyTo;

    // čas poslední úpravy (null = komentář nebyl upravený)
    @Column(name = "edited_at")
    private LocalDateTime editedAt;

    public TripComment() {}

    public TripComment(UserVisitedCountry visit, User user, String text) {
        this.visit = visit;
        this.user = user;
        this.text = text;
    }

    public TripComment(UserVisitedCountry visit, User user, String text, TripComment parent, User replyTo) {
        this(visit, user, text);
        this.parent = parent;
        this.replyTo = replyTo;
    }

    public Long getId() { return id; }
    public UserVisitedCountry getVisit() { return visit; }
    public User getUser() { return user; }
    public String getText() { return text; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getEditedAt() { return editedAt; }
    public TripComment getParent() { return parent; }
    public User getReplyTo() { return replyTo; }

    // úprava textu komentáře autorem
    public void edit(String newText) {
        this.text = newText;
        this.editedAt = LocalDateTime.now();
    }
}
