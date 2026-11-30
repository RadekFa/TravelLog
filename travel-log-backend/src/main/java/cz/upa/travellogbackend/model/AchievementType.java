package cz.upa.travellogbackend.model;

/*
výčtový typ definující způsob vyhodnocení achievementu
celkový počet navštívených zemí jako globální milník
počet zemí navštívených na zadaných kontinentech (achievement.targetContinents)
počet různých navštívených kontinentů
počet zaznamenaných cest, nahraných fotek, dokončených plánovaných tras a přátel
délka nejdelší cesty ve dnech a nejvyšší počet návštěv jednoho státu
počet zápisků v deníku, počet cest popsaných den po dni a počet různých měst v deníku
počet států na seznamu přání a počet splněných snů (cesta do státu ze seznamu přání)
počet lajků na vlastních cestách a počet komentářů u cest ostatních
počet zapsaných výdajů a počet cest s vedenými výdaji
počet cest s kompletně sbaleným balicím seznamem (alespoň 5 položek)
počet nahraných videí (fotky se počítají zvlášť v PHOTOS_UPLOADED)
počet odehraných kol kvízu, kol bez chyby a správných odpovědí celkem; počet splněných výzev
*/
public enum AchievementType {
    TOTAL_COUNTRIES,
    CONTINENT_COUNTRIES,
    CONTINENTS_VISITED,
    TRIPS_TOTAL,
    PHOTOS_UPLOADED,
    LONGEST_TRIP_DAYS,
    REPEAT_VISITS,
    ROUTES_COMPLETED,
    FRIENDS,
    DIARY_ENTRIES,
    DIARY_COMPLETE_TRIPS,
    CITIES_VISITED,
    WISHLIST_SIZE,
    DREAMS_FULFILLED,
    LIKES_RECEIVED,
    COMMENTS_WRITTEN,
    EXPENSES_RECORDED,
    EXPENSE_TRIPS,
    PACKED_TRIPS,
    QUIZ_ROUNDS,
    QUIZ_PERFECT,
    QUIZ_CORRECT,
    CHALLENGES_COMPLETED,
    VIDEOS_UPLOADED
}
