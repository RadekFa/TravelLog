package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.UserVisitedCountry;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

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

    // nejnovější zaznamenané cesty vybraných uživatelů (přehled aktivity přátel)
    @Query("SELECT v FROM UserVisitedCountry v WHERE v.user.id IN :userIds ORDER BY v.createdAt DESC")
    List<UserVisitedCountry> findRecentByUserIds(@Param("userIds") Collection<Long> userIds, Pageable pageable);
}