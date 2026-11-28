package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.ExpenseCategory;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.DecimalMax;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Digits;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.math.BigDecimal;

/**
 požadavky rozpočtu cesty: plánovaná částka a výdaj
 měna je třípísmenný kód ISO 4217 (např. CZK, EUR)
 */
public final class BudgetDtos {

    private BudgetDtos() {}

    // plánovaný rozpočet; obě hodnoty null rozpočet zruší
    public record BudgetRequest(
            @DecimalMin(value = "0.01") @DecimalMax("99999999.99") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @Pattern(regexp = "[A-Z]{3}", message = "Currency must be a three-letter ISO code") String currency
    ) {
        @AssertTrue(message = "Amount and currency must be given together")
        public boolean isComplete() {
            return (amount == null) == (currency == null);
        }
    }

    public record ExpenseRequest(
            @NotNull ExpenseCategory category,
            @NotNull @DecimalMin(value = "0.01") @DecimalMax("99999999.99") @Digits(integer = 10, fraction = 2) BigDecimal amount,
            @NotNull @Pattern(regexp = "[A-Z]{3}", message = "Currency must be a three-letter ISO code") String currency,
            @Size(max = 120, message = "Note must be at most 120 characters") String note
    ) {}
}
