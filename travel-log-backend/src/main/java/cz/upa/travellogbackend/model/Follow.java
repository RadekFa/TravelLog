package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
sledování jedním směrem: follower sleduje followed (nebo o sledování žádá)
přátelé jsou dva uživatelé, kteří se navzájem schváleně sledují
*/
@Entity
@Table(name = "follows")
public class Follow {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "follower_id")
    private User follower;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "followed_id")
    private User followed;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, length = 10)
    private FollowStatus status;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "approved_at")
    private LocalDateTime approvedAt;

    public Follow() {}

    // sledování veřejného účtu platí hned, u ostatních vznikne žádost
    public Follow(User follower, User followed, boolean approved) {
        this.follower = follower;
        this.followed = followed;
        this.status = approved ? FollowStatus.APPROVED : FollowStatus.REQUESTED;
        this.approvedAt = approved ? createdAt : null;
    }

    public void approve() {
        this.status = FollowStatus.APPROVED;
        this.approvedAt = LocalDateTime.now();
    }

    public boolean isApproved() { return status == FollowStatus.APPROVED; }

    // sledování vzniklo schválením žádosti (ne hned u veřejného účtu)
    public boolean wasRequested() { return approvedAt != null && approvedAt.isAfter(createdAt); }

    public Long getId() { return id; }
    public User getFollower() { return follower; }
    public User getFollowed() { return followed; }
    public FollowStatus getStatus() { return status; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getApprovedAt() { return approvedAt; }
}
