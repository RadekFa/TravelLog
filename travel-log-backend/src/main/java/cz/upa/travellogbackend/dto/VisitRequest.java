package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.TransportMode;

import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDate;

/**
 dto reprezentující požadavek na evidenci návštěvy země
 obsahuje iso kód země a časové ohraničení návštěvy
 */
public class VisitRequest {
    @NotBlank
    private String countryCode;

    @NotNull
    private LocalDate arrivalDate;

    @NotNull
    private LocalDate departureDate;

    @Size(max = 5000, message = "Note must be at most 5000 characters")
    private String note;

    // způsob dopravy (nepovinný); neznámá hodnota se odmítne už při čtení požadavku
    private TransportMode transportMode;

    // odjezd nesmí předcházet příjezdu (stejné pravidlo hlídá i CHECK constraint v DB)
    @AssertTrue(message = "Departure date must not be before arrival date")
    public boolean isDateRangeValid() {
        return arrivalDate == null || departureDate == null || !departureDate.isBefore(arrivalDate);
    }

    // gettery a settery pro zpracování dat o návštěvě
    public String getCountryCode() { return countryCode; }
    public void setCountryCode(String countryCode) { this.countryCode = countryCode; }
    public LocalDate getArrivalDate() { return arrivalDate; }
    public void setArrivalDate(LocalDate arrivalDate) { this.arrivalDate = arrivalDate; }
    public LocalDate getDepartureDate() { return departureDate; }
    public void setDepartureDate(LocalDate departureDate) { this.departureDate = departureDate; }
    public String getNote() { return note; }
    public void setNote(String note) { this.note = note; }
    public TransportMode getTransportMode() { return transportMode; }
    public void setTransportMode(TransportMode transportMode) { this.transportMode = transportMode; }
}
