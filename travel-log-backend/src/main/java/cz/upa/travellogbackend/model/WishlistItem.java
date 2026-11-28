package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
stát na seznamu přání uživatele (kam chce jet)
splnění snu se neukládá: sen je splněný, pokud má uživatel do státu cestu s příjezdem v den přidání nebo později
(a cesta už začala – naplánovaná cesta sen ještě nesplní, to hlídají volající)
*/
@Entity
@Table(name = "wishlist_items")
public class WishlistItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @ManyToOne(optional = false)
    @JoinColumn(name = "country_code", columnDefinition = "char(2)")
    private Country country;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public WishlistItem() {}

    public WishlistItem(User user, Country country) {
        this.user = user;
        this.country = country;
    }

    // sen splnila cesta do stejného státu s příjezdem nejdříve v den přidání na seznam
    public boolean isFulfilledBy(UserVisitedCountry trip) {
        return trip.getCountry().getIsoCode().equals(country.getIsoCode())
                && !trip.getArrivalDate().isBefore(createdAt.toLocalDate());
    }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public Country getCountry() { return country; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public void setCreatedAt(LocalDateTime createdAt) { this.createdAt = createdAt; }
}
