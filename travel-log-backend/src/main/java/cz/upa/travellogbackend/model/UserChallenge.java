package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

/*
splněná výzva v daném období (týden od pondělí, nebo měsíc od prvního dne)
definice výzev jsou v ChallengeService, ukládá se jen splnění kvůli bodům a sérii týdnů
*/
@Entity
@Table(name = "user_challenges")
public class UserChallenge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private String code;

    @Column(name = "period_start", nullable = false)
    private LocalDate periodStart;

    @Column(name = "completed_at", nullable = false, updatable = false)
    private LocalDateTime completedAt = LocalDateTime.now();

    public UserChallenge() {}

    public UserChallenge(User user, String code, LocalDate periodStart) {
        this.user = user;
        this.code = code;
        this.periodStart = periodStart;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public String getCode() { return code; }
    public LocalDate getPeriodStart() { return periodStart; }
    public LocalDateTime getCompletedAt() { return completedAt; }
}
