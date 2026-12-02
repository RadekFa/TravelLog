package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.TripCompanion;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/*
repozitář spolucestujících
*/
public interface TripCompanionRepository extends JpaRepository<TripCompanion, Long> {

    Optional<TripCompanion> findByVisitIdAndUserId(Long visitId, Long userId);

    // cesty, na kterých je uživatel označený, od nejnovějšího označení
    @Query("SELECT c FROM TripCompanion c JOIN FETCH c.visit v JOIN FETCH v.user JOIN FETCH v.country"
            + " WHERE c.user.id = :userId ORDER BY c.createdAt DESC")
    List<TripCompanion> findTaggedOf(@Param("userId") Long userId, Pageable pageable);

    // po zablokování zmizí označení mezi oběma uživateli (v obou směrech)
    @Modifying
    @Query("DELETE FROM TripCompanion c WHERE"
            + " (c.user.id = :a AND c.visit.id IN (SELECT v.id FROM UserVisitedCountry v WHERE v.user.id = :b))"
            + " OR (c.user.id = :b AND c.visit.id IN (SELECT v.id FROM UserVisitedCountry v WHERE v.user.id = :a))")
    void deleteBetween(@Param("a") Long a, @Param("b") Long b);
}
