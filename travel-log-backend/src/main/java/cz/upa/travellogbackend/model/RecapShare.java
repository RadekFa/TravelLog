package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
sdílený Rok v cestování: autor zveřejnil shrnutí daného roku v Aktivitě (s nepovinným popiskem)
samotné shrnutí se počítá z cest, neukládá se
*/
@Entity
@Table(name = "recap_shares")
public class RecapShare {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, columnDefinition = "smallint")
    private int year;

    @Column(length = 280)
    private String note;

    @Column(name = "shared_at", nullable = false)
    private LocalDateTime sharedAt = LocalDateTime.now();

    public RecapShare() {}

    public RecapShare(User user, int year, String note) {
        this.user = user;
        this.year = year;
        this.note = note;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public int getYear() { return year; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public LocalDateTime getSharedAt() { return sharedAt; }
}
