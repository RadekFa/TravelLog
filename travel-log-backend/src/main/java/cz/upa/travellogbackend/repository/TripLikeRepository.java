package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.TripLike;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/*
repozitář lajků cest; souhrny pro více cest vrací řádky [id cesty, počet], aby feed nepotřeboval dotaz na každou cestu
*/
public interface TripLikeRepository extends JpaRepository<TripLike, Long> {

    Optional<TripLike> findByVisitIdAndUserId(Long visitId, Long userId);

    // lajky cesty od nejnovějších (kdo cestu ocenil)
    @Query("SELECT l FROM TripLike l JOIN FETCH l.user WHERE l.visit.id = :visitId ORDER BY l.createdAt DESC")
    List<TripLike> findByVisitIdNewestFirst(@Param("visitId") Long visitId);

    // lajky více cest od nejnovějších (náhled lajkujících v přehledu Aktivita)
    @Query("SELECT l FROM TripLike l JOIN FETCH l.user WHERE l.visit.id IN :visitIds ORDER BY l.createdAt DESC, l.id DESC")
    List<TripLike> findByVisitIdsNewestFirst(@Param("visitIds") Collection<Long> visitIds);

    @Query("SELECT l.visit.id, COUNT(l) FROM TripLike l WHERE l.visit.id IN :visitIds GROUP BY l.visit.id")
    List<Object[]> countByVisitIds(@Param("visitIds") Collection<Long> visitIds);

    @Query("SELECT l.visit.id FROM TripLike l WHERE l.visit.id IN :visitIds AND l.user.id = :userId")
    List<Long> findLikedVisitIds(@Param("visitIds") Collection<Long> visitIds, @Param("userId") Long userId);

    // lajky, které uživatel dostal na své cesty (úspěch Oblíbenec)
    long countByVisitUserId(Long ownerId);

    // nejnovější lajky ostatních na cesty uživatele (upozornění ve feedu)
    @Query("SELECT l FROM TripLike l JOIN FETCH l.user JOIN FETCH l.visit v JOIN FETCH v.country " +
           "WHERE v.user.id = :ownerId AND l.user.id <> :ownerId ORDER BY l.createdAt DESC")
    List<TripLike> findRecentOnTripsOf(@Param("ownerId") Long ownerId, Pageable pageable);
}
