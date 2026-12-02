package cz.upa.travellogbackend.dto;

/**
 jiný uživatel, jak ho vidí přihlášený uživatel (v hledání, seznamech, žádostech, aktivitě)
 nikdy neobsahuje e-mail; avatar je vyplněný jen tehdy, když nastavení soukromí dovoluje profil zobrazit
 relation = můj vztah k němu (sleduji, žádám, přátelé = vzájemné sledování, zablokovaný),
 followsMe = jestli on sleduje mě (nebo o to žádá – pak mu sledování můžu schválit)
 */
public record PersonDto(
        Long id,
        String username,
        String fullName,
        String avatarUrl,
        Relation relation,
        FollowState followsMe
) {
    public enum Relation {
        NONE,       // nesleduji, lze sledovat
        REQUESTED,  // požádal(a) jsem o sledování soukromého účtu, čeká se na schválení
        FOLLOWING,  // sleduji (on mě ne)
        FRIEND,     // sledujeme se navzájem = přátelé
        BLOCKED     // přihlášený uživatel tohoto uživatele zablokoval
    }

    public enum FollowState {
        NONE,       // nesleduje mě
        REQUESTED,  // žádá o sledování mě (můžu schválit nebo odmítnout)
        APPROVED    // sleduje mě
    }
}
