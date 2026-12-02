package cz.upa.travellogbackend.service;

import org.junit.jupiter.api.Test;

import java.util.List;

import static org.junit.jupiter.api.Assertions.assertEquals;

class MentionServiceTest {

    @Test
    void extract_FindsDistinctMentionsInOrder() {
        assertEquals(List.of("ema", "ota_2", "ivo.k."), MentionService.extract("@ema a @ota_2, ještě @ema a @ivo.k."));
    }

    @Test
    void extract_IgnoresEmailsAndBareAt() {
        assertEquals(List.of(), MentionService.extract("pište na ema@travel.com nebo @ a @@"));
        assertEquals(List.of("ema"), MentionService.extract("(@ema)"));
    }

    @Test
    void extract_StopsAtLimit() {
        StringBuilder text = new StringBuilder();
        for (int i = 0; i < 15; i++) text.append("@u").append(i).append(' ');
        assertEquals(MentionService.MAX_MENTIONS, MentionService.extract(text.toString()).size());
    }
}
