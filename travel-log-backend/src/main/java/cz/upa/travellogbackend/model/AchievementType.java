package cz.upa.travellogbackend.model;

/*
výčtový typ definující způsob vyhodnocení achievementu
celkový počet navštívených zemí jako globální milník
počet zemí navštívených na zadaných kontinentech (achievement.targetContinents)
počet různých navštívených kontinentů
*/
public enum AchievementType {
    TOTAL_COUNTRIES,
    CONTINENT_COUNTRIES,
    CONTINENTS_VISITED
}
