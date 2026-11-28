package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.time.LocalDateTime;

/*
položka balicího seznamu cesty: z šablony (kód, text překládá frontend) nebo vlastní (text od uživatele)
*/
@Entity
@Table(name = "trip_packing_items")
public class PackingItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visit_id")
    private UserVisitedCountry visit;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private PackingCategory category;

    @Column(name = "item_code")
    private String itemCode;

    private String label;

    @Column(nullable = false)
    private boolean packed;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public PackingItem() {}

    public Long getId() { return id; }
    public UserVisitedCountry getVisit() { return visit; }
    public void setVisit(UserVisitedCountry visit) { this.visit = visit; }
    public PackingCategory getCategory() { return category; }
    public void setCategory(PackingCategory category) { this.category = category; }
    public String getItemCode() { return itemCode; }
    public void setItemCode(String itemCode) { this.itemCode = itemCode; }
    public String getLabel() { return label; }
    public void setLabel(String label) { this.label = label; }
    public boolean isPacked() { return packed; }
    public void setPacked(boolean packed) { this.packed = packed; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
