package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
rozehrané kolo kvízu: otázky vybral server a odpovědi vyhodnocuje on
otázky jsou uložené jako text „typ|stát|možnost,možnost,možnost,možnost“ oddělený středníky
*/
@Entity
@Table(name = "quiz_rounds")
public class QuizRound {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private QuizResult.Mode mode;

    @Column(nullable = false, length = 600)
    private String questions;

    @Column(nullable = false)
    private int answered;

    @Column(nullable = false)
    private int correct;

    @Column(name = "question_started_at", nullable = false)
    private LocalDateTime questionStartedAt = LocalDateTime.now();

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public QuizRound() {}

    public QuizRound(User user, QuizResult.Mode mode, String questions) {
        this.user = user;
        this.mode = mode;
        this.questions = questions;
    }

    // zaznamená odpověď na aktuální otázku a spustí čas další
    public void recordAnswer(boolean wasCorrect, LocalDateTime now) {
        answered++;
        if (wasCorrect) correct++;
        questionStartedAt = now;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public QuizResult.Mode getMode() { return mode; }
    public String getQuestions() { return questions; }
    public int getAnswered() { return answered; }
    public int getCorrect() { return correct; }
    public LocalDateTime getQuestionStartedAt() { return questionStartedAt; }
    public void setQuestionStartedAt(LocalDateTime questionStartedAt) { this.questionStartedAt = questionStartedAt; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
