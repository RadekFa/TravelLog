package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
spolucestující: přítel, kterého autor označil u cesty
*/
@Entity
@Table(name = "trip_companions")
public class TripCompanion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visit_id")
    private UserVisitedCountry visit;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public TripCompanion() {}

    public TripCompanion(UserVisitedCountry visit, User user) {
        this.visit = visit;
        this.user = user;
    }

    public Long getId() { return id; }
    public UserVisitedCountry getVisit() { return visit; }
    public User getUser() { return user; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
