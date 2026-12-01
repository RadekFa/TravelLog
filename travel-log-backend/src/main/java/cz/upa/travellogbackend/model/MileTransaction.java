package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
pohyb cestovatelských mílí: připsání (denní odměna, kolo štěstí, denní úkol) nebo útrata (nákup v obchodě)
ref rozlišuje jednotlivé odměny (např. den nebo den a úkol), aby šly vyzvednout jen jednou
*/
@Entity
@Table(name = "mile_transactions")
public class MileTransaction {

    public enum Reason { CHECKIN, WHEEL, QUEST, QUEST_BONUS, PURCHASE }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false)
    private int amount;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 20)
    private Reason reason;

    @Column(nullable = false, length = 40)
    private String ref;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public MileTransaction() {}

    public MileTransaction(User user, int amount, Reason reason, String ref) {
        this.user = user;
        this.amount = amount;
        this.reason = reason;
        this.ref = ref;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public int getAmount() { return amount; }
    public Reason getReason() { return reason; }
    public String getRef() { return ref; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
