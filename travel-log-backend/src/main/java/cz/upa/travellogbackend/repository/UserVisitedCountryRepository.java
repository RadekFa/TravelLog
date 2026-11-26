package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.UserVisitedCountry;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/*
rozhraní pro přístup k datům o navštívených zemích
využívá jpa repository pro základní databázové operace
umožňuje vyhledání všech záznamů o cestách pro konkrétní id uživatele
*/
public interface UserVisitedCountryRepository extends JpaRepository<UserVisitedCountry, Long> {
    List<UserVisitedCountry> findByUserId(Long userId);

    // nejnovější zaznamenané cesty vybraných uživatelů (přehled aktivity přátel)
    @Query("SELECT v FROM UserVisitedCountry v WHERE v.user.id IN :userIds ORDER BY v.createdAt DESC")
    List<UserVisitedCountry> findRecentByUserIds(@Param("userIds") Collection<Long> userIds, Pageable pageable);
}