package cz.upa.travellogbackend.model;

import jakarta.persistence.*;

import java.util.Arrays;
import java.util.EnumSet;
import java.util.Set;
import java.util.stream.Collectors;

/*
entita definující podmínku cestovatelského úspěchu
identifikuje se textovým kódem, podle kterého frontend dohledá název, popis a ikonu
definuje logiku splnění pomocí typu úspěchu a požadované hodnoty
u typu CONTINENT_COUNTRIES omezuje počítané země na vybrané kontinenty
*/
@Entity
@Table(name = "achievements")
public class Achievement {

    @Id
    private String code;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false)
    private AchievementType type;

    @Column(name = "requirement_value", nullable = false)
    private int requirementValue;

    // kódy kontinentů oddělené čárkou, např. "NA,SA"
    @Column(name = "target_continents")
    private String targetContinents;

    public Achievement() {}

    // převede textový seznam kontinentů na množinu pro snadné porovnání
    public Set<Continent> getTargetContinentSet() {
        if (targetContinents == null || targetContinents.isBlank()) {
            return EnumSet.noneOf(Continent.class);
        }
        return Arrays.stream(targetContinents.split(","))
                .map(String::trim)
                .map(Continent::valueOf)
                .collect(Collectors.toCollection(() -> EnumSet.noneOf(Continent.class)));
    }

    public String getCode() { return code; }
    public void setCode(String code) { this.code = code; }
    public AchievementType getType() { return type; }
    public void setType(AchievementType type) { this.type = type; }
    public int getRequirementValue() { return requirementValue; }
    public void setRequirementValue(int requirementValue) { this.requirementValue = requirementValue; }
    public String getTargetContinents() { return targetContinents; }
    public void setTargetContinents(String targetContinents) { this.targetContinents = targetContinents; }
}
