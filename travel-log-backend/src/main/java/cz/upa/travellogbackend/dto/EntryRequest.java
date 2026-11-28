package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.EntryMood;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;

/**
 požadavek na uložení zápisku v deníku cesty
 zápisek musí mít nadpis nebo text; místo je nepovinné a souřadnice se zadávají obě, nebo žádná
 photoIds jsou fotky cesty, které ke zápisku patří (ostatní fotky se od zápisku odpojí)
 */
public record EntryRequest(
        @NotNull LocalDate entryDate,
        @Size(max = 120, message = "Title must be at most 120 characters") String title,
        @Size(max = 5000, message = "Text must be at most 5000 characters") String text,
        EntryMood mood,
        @Size(max = 120, message = "Place must be at most 120 characters") String placeName,
        @DecimalMin("-90") @DecimalMax("90") BigDecimal latitude,
        @DecimalMin("-180") @DecimalMax("180") BigDecimal longitude,
        List<Long> photoIds
) {
    @AssertTrue(message = "Entry must have a title or text")
    public boolean isContentPresent() {
        return (title != null && !title.isBlank()) || (text != null && !text.isBlank());
    }

    @AssertTrue(message = "Latitude and longitude must be given together")
    public boolean isCoordinatesComplete() {
        return (latitude == null) == (longitude == null);
    }
}
