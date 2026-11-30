package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
výsledek jednoho kola zeměpisného kvízu (otázky skládá frontend z číselníku států)
*/
@Entity
@Table(name = "quiz_results")
public class QuizResult {

    // režimy kvízu: vlajky, hlavní města, mix
    public enum Mode { FLAGS, CAPITALS, MIXED }

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private Mode mode;

    @Column(nullable = false)
    private int score;

    @Column(nullable = false)
    private int total;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public QuizResult() {}

    public QuizResult(User user, Mode mode, int score, int total) {
        this.user = user;
        this.mode = mode;
        this.score = score;
        this.total = total;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public Mode getMode() { return mode; }
    public int getScore() { return score; }
    public int getTotal() { return total; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
