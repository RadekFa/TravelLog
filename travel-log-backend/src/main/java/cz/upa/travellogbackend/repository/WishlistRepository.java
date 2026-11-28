package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.WishlistItem;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/*
repozitář seznamu přání; splněné sny se počítají dotazem nad cestami (nic se kvůli nim neukládá)
*/
public interface WishlistRepository extends JpaRepository<WishlistItem, Long> {

    List<WishlistItem> findByUserIdOrderByCreatedAtDesc(Long userId);

    Optional<WishlistItem> findByUserIdAndCountryIsoCode(Long userId, String isoCode);

    // počet splněných snů vybraných uživatelů (jen cestami, které už začaly): [id uživatele, počet]
    @Query("SELECT w.user.id, COUNT(w) FROM WishlistItem w WHERE w.user.id IN :userIds AND EXISTS (" +
           "SELECT v.id FROM UserVisitedCountry v WHERE v.user = w.user AND v.country = w.country " +
           "AND v.arrivalDate >= CAST(w.createdAt AS LocalDate) AND v.arrivalDate <= :today) GROUP BY w.user.id")
    List<Object[]> countFulfilledByUserIds(@Param("userIds") Collection<Long> userIds, @Param("today") LocalDate today);
}
