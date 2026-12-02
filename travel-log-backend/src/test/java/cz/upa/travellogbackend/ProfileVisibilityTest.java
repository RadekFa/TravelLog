package cz.upa.travellogbackend;

import cz.upa.travellogbackend.model.ProfileVisibility;
import org.junit.jupiter.params.ParameterizedTest;
import org.junit.jupiter.params.provider.CsvSource;

import static org.junit.jupiter.api.Assertions.assertEquals;

class ProfileVisibilityTest {

    // úplná tabulka rozhodnutí: kdo smí vidět profil při jakém nastavení soukromí
    @ParameterizedTest(name = "{0}: vlastník={1}, přítel={2} -> {3}")
    @CsvSource({
            "PUBLIC,  false, false, true",
            "PUBLIC,  false, true,  true",
            "FOLLOWERS, false, false, false",
            "FOLLOWERS, false, true,  true",
            "PRIVATE, false, false, false",
            "PRIVATE, false, true,  false",
            "PUBLIC,  true,  false, true",
            "FOLLOWERS, true,  false, true",
            "PRIVATE, true,  false, true",
    })
    void allows_ShouldFollowPrivacyRules(ProfileVisibility visibility, boolean isOwner, boolean areFriends, boolean expected) {
        assertEquals(expected, visibility.allows(isOwner, areFriends));
    }
}
