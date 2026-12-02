package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.RecapShare;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/*
repozitář sdílených shrnutí roku
*/
public interface RecapShareRepository extends JpaRepository<RecapShare, Long> {

    Optional<RecapShare> findByUserIdAndYear(Long userId, int year);

    List<RecapShare> findByUserId(Long userId);

    // nejnověji sdílená shrnutí vybraných uživatelů pro Aktivitu; before = sdílená dřív (další stránka)
    @Query("SELECT r FROM RecapShare r JOIN FETCH r.user WHERE r.user.id IN :userIds"
            + " AND (:before IS NULL OR r.sharedAt < :before) ORDER BY r.sharedAt DESC")
    List<RecapShare> findRecentByUserIds(@Param("userIds") Collection<Long> userIds,
                                         @Param("before") LocalDateTime before, Pageable pageable);
}
