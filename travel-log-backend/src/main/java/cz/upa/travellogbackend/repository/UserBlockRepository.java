package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.UserBlock;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/*
repozitář blokování mezi uživateli
*/
public interface UserBlockRepository extends JpaRepository<UserBlock, Long> {

    Optional<UserBlock> findByBlockerIdAndBlockedId(Long blockerId, Long blockedId);

    // blokování mezi dvěma uživateli v libovolném směru
    @Query("SELECT COUNT(b) > 0 FROM UserBlock b WHERE (b.blocker.id = :a AND b.blocked.id = :b) OR (b.blocker.id = :b AND b.blocked.id = :a)")
    boolean existsBetween(@Param("a") Long userA, @Param("b") Long userB);

    // koho uživatel zablokoval (nejnovější první)
    @Query("SELECT b FROM UserBlock b JOIN FETCH b.blocked WHERE b.blocker.id = :userId ORDER BY b.createdAt DESC")
    List<UserBlock> findByBlocker(@Param("userId") Long userId);

    @Query("SELECT b.blocked.id FROM UserBlock b WHERE b.blocker.id = :userId")
    List<Long> findBlockedIds(@Param("userId") Long userId);

    @Query("SELECT b.blocker.id FROM UserBlock b WHERE b.blocked.id = :userId")
    List<Long> findBlockerIds(@Param("userId") Long userId);
}
