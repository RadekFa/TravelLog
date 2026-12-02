package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.Country;
import cz.upa.travellogbackend.model.EntryMood;
import cz.upa.travellogbackend.model.ExpenseCategory;
import cz.upa.travellogbackend.model.PackingCategory;
import cz.upa.travellogbackend.model.TransportMode;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 objekt pro přenos dat o cestě včetně poznámky, fotografií a zápisků deníku
 fotografie nesou podepsaný odkaz s omezenou platností, ne cestu k souboru na disku
 */
public record VisitDto(
        Long id,
        Country country,
        LocalDate arrivalDate,
        LocalDate departureDate,
        String note,
        TransportMode transportMode,
        List<Photo> photos,
        List<Entry> entries,
        // trasa, ze které cesta vznikla (jen pro vlastníka – trasy jsou soukromé)
        Long routeId,
        String routeName,
        // rozpočet a výdaje (jen pro vlastníka – finance se přátelům neukazují)
        BigDecimal budgetAmount,
        String budgetCurrency,
        List<Expense> expenses,
        // balicí seznam (jen pro vlastníka)
        List<Packing> packing,
        // spolucestující (přátelé označení autorem; zablokované účty se neukazují)
        List<Companion> companions
) {
    public record Companion(Long id, String username) {}

    public record Packing(Long id, PackingCategory category, String code, String label, boolean packed) {}

    public record Expense(Long id, ExpenseCategory category, BigDecimal amount, String currency, String note, LocalDateTime createdAt) {}

    // entryId: zápisek deníku, ke kterému fotka patří (null = jen v galerii cesty)
    // médium cesty: fotka, nebo video (video = true)
    public record Photo(Long id, String url, String caption, LocalDateTime createdAt, Long entryId, boolean video) {}

    public record Entry(Long id, LocalDate entryDate, String title, String text, EntryMood mood,
                        String placeName, BigDecimal latitude, BigDecimal longitude) {}
}
