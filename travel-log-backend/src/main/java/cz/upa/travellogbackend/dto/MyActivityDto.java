package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.ActivityAudience;

import java.util.List;

/**
 moje aktivita: vlastní příspěvky (cesty a sdílené úspěchy) a komu se skutečně zobrazují
 audience je vyhodnocené publikum (soukromý profil = ONLY_ME, se všemi jen s veřejným profilem), friends = počet přátel
 */
public record MyActivityDto(ActivityAudience audience, long friends, List<FeedItemDto> items) {}
