package cz.upa.travellogbackend.model;

import com.fasterxml.jackson.annotation.JsonIgnore;
import jakarta.persistence.*;
import org.hibernate.annotations.BatchSize;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/*
entita představující konkrétní záznam o navštívené zemi uživatelem (cestu)
propojuje uživatelský účet s konkrétním státem z číselníku zemí
uchovává časové rozmezí cesty, textovou poznámku, připojené fotografie a zápisky deníku
slouží jako podklad pro výpočet cestovatelských statistik a úspěchů
*/
@Entity
@Table(name = "user_visited_countries")
public class UserVisitedCountry {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne
    @JoinColumn(name = "user_id")
    @JsonIgnore
    private User user;

    @ManyToOne(optional = false)
    @JoinColumn(name = "country_code", columnDefinition = "char(2)")
    private Country country;

    @Column(nullable = false)
    private LocalDate arrivalDate;

    @Column(nullable = false)
    private LocalDate departureDate;

    @Column(columnDefinition = "text")
    private String note;

    // trasa, ze které cesta vznikla převodem zastávek (nepovinné)
    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "route_id")
    @JsonIgnore
    private PlannedRoute route;

    @Enumerated(EnumType.STRING)
    @Column(name = "transport_mode")
    private TransportMode transportMode; // způsob dopravy (nepovinný)

    // čas zaznamenání cesty (pro přehled aktivity přátel)
    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    // fotky v pořadí nahrání; smazání cesty smaže i jejich záznamy
    @OneToMany(mappedBy = "visit", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("createdAt ASC, id ASC")
    @BatchSize(size = 50) // fotky více cest se načtou jedním dotazem místo dotazu pro každou cestu
    @JsonIgnore
    private List<TripPhoto> photos = new ArrayList<>();

    // zápisky deníku chronologicky; smazání cesty smaže i deník
    @OneToMany(mappedBy = "visit", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("entryDate ASC, id ASC")
    @BatchSize(size = 50)
    @JsonIgnore
    private List<TripEntry> entries = new ArrayList<>();

    public UserVisitedCountry() {}

    public Long getId() { return id; }
    public void setId(Long id) { this.id = id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public Country getCountry() { return country; }
    public void setCountry(Country country) { this.country = country; }
    public LocalDate getArrivalDate() { return arrivalDate; }
    public void setArrivalDate(LocalDate arrivalDate) { this.arrivalDate = arrivalDate; }
    public LocalDate getDepartureDate() { return departureDate; }
    public void setDepartureDate(LocalDate departureDate) { this.departureDate = departureDate; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public TransportMode getTransportMode() { return transportMode; }
    public void setTransportMode(TransportMode transportMode) { this.transportMode = transportMode; }
    public PlannedRoute getRoute() { return route; }
    public void setRoute(PlannedRoute route) { this.route = route; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public List<TripPhoto> getPhotos() { return photos; }
    public List<TripEntry> getEntries() { return entries; }

    public void addPhoto(TripPhoto photo) {
        photo.setVisit(this);
        photos.add(photo);
    }

    public void addEntry(TripEntry entry) {
        entry.setVisit(this);
        entries.add(entry);
    }
}
