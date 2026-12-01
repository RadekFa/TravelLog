package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDate;
import java.time.LocalDateTime;

/*
zakoupená odměna z obchodu za míle; u kuponu ukázkový kód a platnost, u extra točení bez kuponu
*/
@Entity
@Table(name = "reward_purchases")
public class RewardPurchase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(name = "reward_code", nullable = false, length = 30)
    private String rewardCode;

    @Column(nullable = false)
    private int cost;

    @Column(name = "voucher_code", length = 20)
    private String voucherCode;

    @Column(name = "valid_until")
    private LocalDate validUntil;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public RewardPurchase() {}

    public RewardPurchase(User user, String rewardCode, int cost, String voucherCode, LocalDate validUntil) {
        this.user = user;
        this.rewardCode = rewardCode;
        this.cost = cost;
        this.voucherCode = voucherCode;
        this.validUntil = validUntil;
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public String getRewardCode() { return rewardCode; }
    public int getCost() { return cost; }
    public String getVoucherCode() { return voucherCode; }
    public LocalDate getValidUntil() { return validUntil; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
