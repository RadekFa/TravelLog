package cz.upa.travellogbackend.dto;

import java.time.LocalDateTime;

/**
 objekt pro přenos dat o cestovatelských úspěších
 nese kód úspěchu, podle kterého frontend dohledá přeložený název, popis a ikonu
 obsahuje stav splnění, progres uživatele k danému cíli a okamžik získání
 */
public class AchievementDto {
    private String code;
    private String type;
    private boolean unlocked;
    private int requirementValue;
    private int currentValue;
    private LocalDateTime earnedAt;
    // podíl uživatelů, kteří úspěch získali (v procentech), pro zobrazení vzácnosti
    private double holdersPercent;

    public AchievementDto(String code, String type, boolean unlocked,
                          int requirementValue, int currentValue, LocalDateTime earnedAt, double holdersPercent) {
        this.code = code;
        this.type = type;
        this.unlocked = unlocked;
        this.requirementValue = requirementValue;
        this.currentValue = currentValue;
        this.earnedAt = earnedAt;
        this.holdersPercent = holdersPercent;
    }

    // gettery pro serializaci objektu do formátu json
    public String getCode() { return code; }
    public String getType() { return type; }
    public boolean isUnlocked() { return unlocked; }
    public int getRequirementValue() { return requirementValue; }
    public int getCurrentValue() { return currentValue; }
    public LocalDateTime getEarnedAt() { return earnedAt; }
    public double getHoldersPercent() { return holdersPercent; }
}
