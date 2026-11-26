package cz.upa.travellogbackend.model;

import jakarta.persistence.*;
import java.time.LocalDate;

/*
zastávka plánované trasy – stát a volitelně plánovaný příjezd a odjezd
data jsou potřeba až při dokončení trasy, kdy se zastávka převádí na skutečnou cestu
*/
@Entity
@Table(name = "route_stops")
public class RouteStop {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(optional = false)
    @JoinColumn(name = "route_id")
    private PlannedRoute route;

    @Column(nullable = false)
    private int position;

    @ManyToOne(optional = false)
    @JoinColumn(name = "country_code", columnDefinition = "char(2)")
    private Country country;

    @Column(name = "arrival_date")
    private LocalDate arrivalDate;

    @Column(name = "departure_date")
    private LocalDate departureDate;

    public RouteStop() {}

    public RouteStop(Country country, LocalDate arrivalDate, LocalDate departureDate) {
        this.country = country;
        this.arrivalDate = arrivalDate;
        this.departureDate = departureDate;
    }

    public boolean hasDates() { return arrivalDate != null && departureDate != null; }

    public Long getId() { return id; }
    public PlannedRoute getRoute() { return route; }
    public void setRoute(PlannedRoute route) { this.route = route; }
    public int getPosition() { return position; }
    public void setPosition(int position) { this.position = position; }
    public Country getCountry() { return country; }
    public LocalDate getArrivalDate() { return arrivalDate; }
    public LocalDate getDepartureDate() { return departureDate; }
}
