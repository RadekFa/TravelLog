package cz.upa.travellogbackend.model;

import jakarta.persistence.*;
import java.time.LocalDateTime;

/*
entita vztahu mezi dvěma uživateli – žádost o přátelství nebo přijaté přátelství
requester je ten, kdo žádost poslal, addressee ten, kdo ji přijímá
databáze (generované sloupce user_low/user_high) nedovolí dva záznamy pro stejnou dvojici
*/
@Entity
@Table(name = "friendships")
public class Friendship {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "requester_id")
    private User requester;

    @ManyToOne(optional = false)
    @JoinColumn(name = "addressee_id")
    private User addressee;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private FriendshipStatus status = FriendshipStatus.PENDING;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "accepted_at")
    private LocalDateTime acceptedAt;

    public Friendship() {}

    public Friendship(User requester, User addressee) {
        this.requester = requester;
        this.addressee = addressee;
    }

    public void accept() {
        this.status = FriendshipStatus.ACCEPTED;
        this.acceptedAt = LocalDateTime.now();
    }

    // vzájemné sledování skončí jednou stranou: dál sleduje jen follower (vztah je zase jednostranný)
    public void followedOnlyBy(User follower) {
        User followed = otherThan(follower);
        this.requester = follower;
        this.addressee = followed;
        this.status = FriendshipStatus.PENDING;
        this.acceptedAt = null;
    }

    // druhý účastník vztahu z pohledu zadaného uživatele
    public User otherThan(User user) {
        return requester.getId().equals(user.getId()) ? addressee : requester;
    }

    public boolean involves(User user) {
        return requester.getId().equals(user.getId()) || addressee.getId().equals(user.getId());
    }

    public Long getId() { return id; }
    public User getRequester() { return requester; }
    public User getAddressee() { return addressee; }
    public FriendshipStatus getStatus() { return status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getAcceptedAt() { return acceptedAt; }
}
