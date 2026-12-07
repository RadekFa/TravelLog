package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.ContentReport;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Map;

/**
 nahlášení obsahu uživatelem a fronta nahlášeného obsahu pro administrátora
 */
public final class ReportDtos {

    private ReportDtos() {}

    public record ReportRequest(@NotNull ContentReport.TargetType targetType, @NotNull Long targetId,
                                @NotNull ContentReport.Reason reason, @Size(max = 500) String detail) {}

    // akce administrátora: ponechat, odebrat obsah (smazat komentář / popisek cesty / zprávu), zablokovat autora
    public enum Action { KEEP, REMOVE, BLOCK_USER }

    public record ResolveRequest(@NotNull Action action) {}

    public record Photo(Long id, String url, boolean video) {}

    // nahlášený obsah se všemi nahlášeními: jeden řádek fronty
    // u zprávy chybí cesta (tripId, countryCode) a fotky jsou obrázky zprávy
    // exists = obsah ještě existuje (komentář nebo zprávu mohl mezitím smazat autor); canBlock = autora jde zablokovat (není administrátor ani zablokovaný)
    public record ReportedItem(ContentReport.TargetType targetType, Long targetId, Long tripId, String countryCode,
                               AdminDtos.Owner owner, boolean ownerBlocked, boolean canBlock, boolean exists, String text, List<Photo> photos,
                               long reports, Map<String, Long> reasons, List<String> details,
                               LocalDateTime firstReportedAt, LocalDateTime lastReportedAt,
                               ContentReport.Resolution resolution, LocalDateTime resolvedAt, String resolvedBy) {}
}
