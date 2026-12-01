package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.UserVisitedCountry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

/*
rozhraní pro přístup k datům o navštívených zemích
využívá jpa repository pro základní databázové operace
umožňuje vyhledání všech záznamů o cestách pro konkrétní id uživatele
*/
public interface UserVisitedCountryRepository extends JpaRepository<UserVisitedCountry, Long> {
    List<UserVisitedCountry> findByUserId(Long userId);

    // cesty vzniklé převodem dané trasy
    List<UserVisitedCountry> findByRouteIdOrderByArrivalDateAsc(Long routeId);

    // nejnavštěvovanější státy: [ISO kód, počet cest, počet různých cestovatelů]
    @Query("SELECT v.country.isoCode, COUNT(v), COUNT(DISTINCT v.user.id) FROM UserVisitedCountry v " +
           "GROUP BY v.country.isoCode ORDER BY COUNT(v) DESC, v.country.isoCode")
    List<Object[]> findTopCountries(Pageable pageable);

    // počet uživatelů, kteří od daného okamžiku zaznamenali cestu (aktivní uživatelé)
    @Query("SELECT COUNT(DISTINCT v.user.id) FROM UserVisitedCountry v WHERE v.createdAt >= :since")
    long countActiveUsersSince(@Param("since") LocalDateTime since);

    // cesty s poznámkou od nejnovějších (moderace obsahu)
    @Query(value = "SELECT v FROM UserVisitedCountry v JOIN FETCH v.user JOIN FETCH v.country WHERE v.note IS NOT NULL ORDER BY v.createdAt DESC",
           countQuery = "SELECT COUNT(v) FROM UserVisitedCountry v WHERE v.note IS NOT NULL")
    Page<UserVisitedCountry> findRecentWithNote(Pageable pageable);

    // nově zaznamenané cesty po dnech: [datum, počet]
    @Query("SELECT CAST(v.createdAt AS LocalDate), COUNT(v) FROM UserVisitedCountry v WHERE v.createdAt >= :since GROUP BY CAST(v.createdAt AS LocalDate)")
    List<Object[]> countDailyNewTrips(@Param("since") LocalDateTime since);

    // souhrn cest vybraných uživatelů: [id uživatele, počet států, počet kontinentů, počet cest]
    @Query("SELECT v.user.id, COUNT(DISTINCT v.country.isoCode), COUNT(DISTINCT v.country.continent), COUNT(v) " +
           "FROM UserVisitedCountry v WHERE v.user.id IN :userIds GROUP BY v.user.id")
    List<Object[]> summarizeByUserIds(@Param("userIds") Collection<Long> userIds);

    // totéž jen pro cesty, které už začaly (naplánované cesty se do bodů a žebříčku nepočítají)
    @Query("SELECT v.user.id, COUNT(DISTINCT v.country.isoCode), COUNT(DISTINCT v.country.continent), COUNT(v) " +
           "FROM UserVisitedCountry v WHERE v.user.id IN :userIds AND v.arrivalDate <= :today GROUP BY v.user.id")
    List<Object[]> summarizeStartedByUserIds(@Param("userIds") Collection<Long> userIds, @Param("today") LocalDate today);

    // nejnovější zaznamenané cesty vybraných uživatelů (přehled aktivity přátel); before = zapsané dřív (další stránka)
    @Query("SELECT v FROM UserVisitedCountry v WHERE v.user.id IN :userIds AND (:before IS NULL OR v.createdAt < :before)"
            + " ORDER BY v.createdAt DESC")
    List<UserVisitedCountry> findRecentByUserIds(@Param("userIds") Collection<Long> userIds,
                                                 @Param("before") java.time.LocalDateTime before, Pageable pageable);
}