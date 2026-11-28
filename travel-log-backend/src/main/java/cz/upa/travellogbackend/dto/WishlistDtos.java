package cz.upa.travellogbackend.dto;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/**
 objekty pro přenos seznamu přání
 fulfilledOn je den příjezdu první cesty, která sen splnila (null = zatím nesplněno)
 */
public final class WishlistDtos {

    private WishlistDtos() {}

    public record Item(String countryCode, LocalDateTime createdAt, LocalDate fulfilledOn) {}

    // výsledek změny seznamu: aktuální seznam a úspěchy, které uživatel touto změnou získal
    public record Result(List<Item> items, List<AchievementDto> newlyUnlocked) {}
}
