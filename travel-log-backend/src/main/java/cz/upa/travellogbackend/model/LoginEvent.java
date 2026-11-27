package cz.upa.travellogbackend.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/*
záznam pokusu o přihlášení k existujícímu účtu (historie přihlášení v administraci)
ukládá výsledek, IP adresu a zkrácenou identifikaci prohlížeče; záznamy se po 180 dnech mažou
*/
@Entity
@Table(name = "login_events")
public class LoginEvent {

    public enum Outcome { SUCCESS, WRONG_PASSWORD, BLOCKED }

    // delší identifikace prohlížeče se zkrátí na velikost sloupce
    public static final int USER_AGENT_MAX = 255;

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Outcome outcome;

    @Column(name = "ip_address")
    private String ipAddress;

    @Column(name = "user_agent")
    private String userAgent;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public LoginEvent() {}

    public LoginEvent(User user, Outcome outcome, String ipAddress, String userAgent) {
        this.user = user;
        this.outcome = outcome;
        this.ipAddress = ipAddress;
        this.userAgent = userAgent != null && userAgent.length() > USER_AGENT_MAX ? userAgent.substring(0, USER_AGENT_MAX) : userAgent;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public Outcome getOutcome() { return outcome; }
    public String getIpAddress() { return ipAddress; }
    public String getUserAgent() { return userAgent; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
