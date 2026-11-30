package cz.upa.travellogbackend.dto;

/**
 jiný uživatel, jak ho vidí přihlášený uživatel (v hledání, seznamu přátel, žádostech, aktivitě)
 nikdy neobsahuje e-mail; avatar je vyplněný jen tehdy, když nastavení soukromí dovoluje profil zobrazit
 relation popisuje vztah k přihlášenému uživateli, requestId je id čekající žádosti (pokud existuje)
 */
public record PersonDto(
        Long id,
        String username,
        String fullName,
        String avatarUrl,
        Relation relation,
        Long requestId
) {
    public enum Relation {
        NONE,             // žádný vztah, lze poslat žádost
        FRIEND,           // přátelé
        REQUEST_SENT,     // přihlášený uživatel poslal žádost, čeká se na odpověď
        REQUEST_RECEIVED, // tento uživatel poslal žádost přihlášenému
        BLOCKED           // přihlášený uživatel tohoto uživatele zablokoval
    }
}
