package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;

/*
zápisek v deníku cesty: jeden den (případně jeho část) s textem, náladou a místem
datum zápisku leží v termínu cesty; na jeden den může připadat více zápisků (např. dvě města)
místo je volný název (obvykle město) se souřadnicemi pro zobrazení na mapě cesty
*/
@Entity
@Table(name = "trip_entries")
public class TripEntry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "visit_id")
    private UserVisitedCountry visit;

    @Column(name = "entry_date", nullable = false)
    private LocalDate entryDate;

    private String title;

    @Column(columnDefinition = "text")
    private String text;

    @Enumerated(EnumType.STRING)
    private EntryMood mood;

    @Column(name = "place_name")
    private String placeName;

    @Column(precision = 9, scale = 6)
    private BigDecimal latitude;

    @Column(precision = 9, scale = 6)
    private BigDecimal longitude;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public TripEntry() {}

    public Long getId() { return id; }
    public UserVisitedCountry getVisit() { return visit; }
    public void setVisit(UserVisitedCountry visit) { this.visit = visit; }
    public LocalDate getEntryDate() { return entryDate; }
    public void setEntryDate(LocalDate entryDate) { this.entryDate = entryDate; }
    public String getTitle() { return title; }
    public void setTitle(String title) { this.title = title; }
    public String getText() { return text; }
    public void setText(String text) { this.text = text; }
    public EntryMood getMood() { return mood; }
    public void setMood(EntryMood mood) { this.mood = mood; }
    public String getPlaceName() { return placeName; }
    public void setPlaceName(String placeName) { this.placeName = placeName; }
    public BigDecimal getLatitude() { return latitude; }
    public void setLatitude(BigDecimal latitude) { this.latitude = latitude; }
    public BigDecimal getLongitude() { return longitude; }
    public void setLongitude(BigDecimal longitude) { this.longitude = longitude; }
    public LocalDateTime getCreatedAt() { return createdAt; }
}
