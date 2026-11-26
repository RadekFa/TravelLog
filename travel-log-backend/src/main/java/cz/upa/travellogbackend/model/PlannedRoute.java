package cz.upa.travellogbackend.model;

import jakarta.persistence.*;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/*
entita plánované trasy – uspořádaný seznam zastávek (států), které chce uživatel navštívit
trasa může mít plánovaný termín a poznámku; vidí ji jen její autor
po dokončení se zastávky převedou na skutečné cesty a trasa se označí časem dokončení
*/
@Entity
@Table(name = "planned_routes")
public class PlannedRoute {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "user_id")
    private User user;

    @Column(nullable = false, length = 100)
    private String name;

    @Column(name = "planned_start")
    private LocalDate plannedStart;

    @Column(name = "planned_end")
    private LocalDate plannedEnd;

    @Column(columnDefinition = "text")
    private String note;

    @Column(name = "created_at", nullable = false, updatable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "completed_at")
    private LocalDateTime completedAt;

    // zastávky v pořadí trasy; úprava trasy nahradí celý seznam
    @OneToMany(mappedBy = "route", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("position ASC")
    private List<RouteStop> stops = new ArrayList<>();

    public PlannedRoute() {}

    public void replaceStops(List<RouteStop> newStops) {
        stops.clear();
        for (int i = 0; i < newStops.size(); i++) {
            RouteStop stop = newStops.get(i);
            stop.setRoute(this);
            stop.setPosition(i);
            stops.add(stop);
        }
    }

    public boolean isCompleted() { return completedAt != null; }

    public void markCompleted() { this.completedAt = LocalDateTime.now(); }

    public Long getId() { return id; }
    public User getUser() { return user; }
    public void setUser(User user) { this.user = user; }
    public String getName() { return name; }
    public void setName(String name) { this.name = name; }
    public LocalDate getPlannedStart() { return plannedStart; }
    public void setPlannedStart(LocalDate plannedStart) { this.plannedStart = plannedStart; }
    public LocalDate getPlannedEnd() { return plannedEnd; }
    public void setPlannedEnd(LocalDate plannedEnd) { this.plannedEnd = plannedEnd; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public LocalDateTime getCreatedAt() { return createdAt; }
    public LocalDateTime getCompletedAt() { return completedAt; }
    public List<RouteStop> getStops() { return stops; }
}
