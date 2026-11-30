package cz.upa.travellogbackend.dto;

/**
 objekty pro přenos dat gamifikace: zkušenostní body (XP), úroveň a žebříček přátel
 rank je kód cestovatelského titulu, text dohledá frontend
 */
public final class GamificationDtos {

    private GamificationDtos() {}

    // z čeho se skládají body uživatele
    public record Breakdown(long countries, long continents, long trips, long achievements, long photos,
                            long entries, long cities, long dreams, long challenges) {}

    // úroveň: celkové body, číslo úrovně a hranice bodů aktuální a další úrovně
    public record Level(long xp, int level, long levelStartXp, long nextLevelXp, String rank, Breakdown breakdown) {}

    // řádek žebříčku přátel (soukromé profily a zablokované účty se nezobrazují)
    public record LeaderboardEntry(PersonDto person, boolean me, long xp, int level, String rank,
                                   long countries, long continents) {}
}
