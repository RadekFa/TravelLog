package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.ActivityAudience;

import java.util.List;

/**
 moje aktivita: vlastní příspěvky (cesty a sdílené úspěchy) a komu se skutečně zobrazují
 audience je vyhodnocené publikum („jen já“ = ONLY_ME, se všemi jen s veřejným účtem), followers = počet sledujících
 */
public record MyActivityDto(ActivityAudience audience, long followers, List<FeedItemDto> items) {}
