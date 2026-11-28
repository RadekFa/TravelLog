package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.PackingCategory;
import jakarta.validation.Valid;
import jakarta.validation.constraints.AssertTrue;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

import java.util.List;

/**
 požadavky balicího seznamu: přidání položek (najednou celý návrh) a odškrtnutí
 položka má buď kód šablony (malá písmena a podtržítka), nebo vlastní text
 */
public final class PackingDtos {

    private PackingDtos() {}

    public record ItemRequest(
            @NotNull PackingCategory category,
            @Pattern(regexp = "[a-z_]{2,40}", message = "Invalid item code") String code,
            @Size(max = 80, message = "Item must be at most 80 characters") String label
    ) {
        @AssertTrue(message = "Item needs either a code or a label")
        public boolean isTextValid() {
            boolean hasCode = code != null;
            boolean hasLabel = label != null && !label.isBlank();
            return hasCode != hasLabel;
        }
    }

    public record AddRequest(@NotEmpty @Size(max = 60) List<@Valid ItemRequest> items) {}

    public record PackedRequest(@NotNull Boolean packed) {}
}
