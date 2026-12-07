package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
nahlášení nevhodného obsahu: kdo, co (cesta, komentář nebo soukromá zpráva), proč a jak ho administrátor vyřídil
trip je cesta, ke které obsah patří (u zprávy prázdná)
*/
@Entity
@Table(name = "content_reports")
public class ContentReport {

    public enum TargetType { TRIP, COMMENT, MESSAGE }

    public enum Reason { SPAM, OFFENSIVE, INAPPROPRIATE, PRIVACY, OTHER }

    // ponecháno, obsah odebrán, autor zablokován
    public enum Resolution { KEPT, REMOVED, BLOCKED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "reporter_id")
    private User reporter;

    @Enumerated(EnumType.STRING)
    @Column(name = "target_type", nullable = false, length = 10)
    private TargetType targetType;

    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "trip_id")
    private UserVisitedCountry trip;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "owner_id")
    private User owner;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Reason reason;

    @Column(length = 500)
    private String detail;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;

    @Enumerated(EnumType.STRING)
    @Column(length = 10)
    private Resolution resolution;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "resolved_by")
    private User resolvedBy;

    public ContentReport() {}

    public ContentReport(User reporter, TargetType targetType, Long targetId, UserVisitedCountry trip, User owner,
                         Reason reason, String detail) {
        this.reporter = reporter;
        this.targetType = targetType;
        this.targetId = targetId;
        this.trip = trip;
        this.owner = owner;
        this.reason = reason;
        this.detail = detail;
    }

    public void resolve(Resolution resolution, User admin, LocalDateTime when) {
        this.resolution = resolution;
        this.resolvedBy = admin;
        this.resolvedAt = when;
    }

    public Long getId() { return id; }
    public User getReporter() { return reporter; }
    public TargetType getTargetType() { return targetType; }
    public Long getTargetId() { return targetId; }
    public UserVisitedCountry getTrip() { return trip; }
    public User getOwner() { return owner; }
    public Reason getReason() { return reason; }
    public String getDetail() { return detail; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getResolvedAt() { return resolvedAt; }
    public Resolution getResolution() { return resolution; }
    public User getResolvedBy() { return resolvedBy; }
}
