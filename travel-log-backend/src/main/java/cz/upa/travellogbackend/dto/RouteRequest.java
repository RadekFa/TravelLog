package cz.upa.travellogbackend.dto;

import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;
import java.util.List;

/**
 požadavek na vytvoření nebo úpravu plánované trasy
 zastávky jsou v pořadí trasy; úprava nahradí všechny dosavadní zastávky
 */
public record RouteRequest(
        @NotBlank @Size(max = 100, message = "Name must be at most 100 characters") String name,
        LocalDate plannedStart,
        LocalDate plannedEnd,
        @Size(max = 5000, message = "Note must be at most 5000 characters") String note,
        @NotEmpty(message = "A route needs at least one stop")
        @Size(max = 30, message = "A route can have at most 30 stops")
        List<@Valid Stop> stops
) {
    @AssertTrue(message = "Planned end must not be before planned start")
    public boolean isDateRangeValid() {
        return plannedStart == null || plannedEnd == null || !plannedEnd.isBefore(plannedStart);
    }

    public record Stop(@NotBlank String countryCode, LocalDate arrivalDate, LocalDate departureDate) {
        @AssertTrue(message = "Departure date must not be before arrival date")
        public boolean isDateRangeValid() {
            return arrivalDate == null || departureDate == null || !departureDate.isBefore(arrivalDate);
        }
    }
}
