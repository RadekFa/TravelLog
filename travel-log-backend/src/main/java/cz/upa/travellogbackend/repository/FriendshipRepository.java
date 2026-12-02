package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.Friendship;
import cz.upa.travellogbackend.model.FriendshipStatus;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/*
repozitář vztahů mezi uživateli (žádosti o přátelství a přátelství)
vztah je nesměrový: dotazy hledají uživatele na obou stranách záznamu
*/
public interface FriendshipRepository extends JpaRepository<Friendship, Long> {

    // vztah mezi dvěma uživateli bez ohledu na to, kdo žádost poslal
    @Query("SELECT f FROM Friendship f WHERE (f.requester.id = :a AND f.addressee.id = :b) OR (f.requester.id = :b AND f.addressee.id = :a)")
    Optional<Friendship> findBetween(@Param("a") Long userA, @Param("b") Long userB);

    // všechny vztahy uživatele bez ohledu na stav
    @Query("SELECT f FROM Friendship f WHERE f.requester.id = :userId OR f.addressee.id = :userId")
    List<Friendship> findAllInvolving(@Param("userId") Long userId);

    // všechny vztahy uživatele v daném stavu (např. přijatá přátelství)
    @Query("SELECT f FROM Friendship f WHERE f.status = :status AND (f.requester.id = :userId OR f.addressee.id = :userId)")
    List<Friendship> findAllOfUser(@Param("userId") Long userId, @Param("status") FriendshipStatus status);

    List<Friendship> findByAddresseeIdAndStatusOrderByCreatedAtDesc(Long addresseeId, FriendshipStatus status);

    List<Friendship> findByRequesterIdAndStatusOrderByCreatedAtDesc(Long requesterId, FriendshipStatus status);

    long countByAddresseeIdAndStatus(Long addresseeId, FriendshipStatus status);

    long countByRequesterIdAndStatus(Long requesterId, FriendshipStatus status);

    long countByStatus(FriendshipStatus status);

    // počet přátel uživatele (přijatá přátelství na kterékoli straně)
    @Query("SELECT COUNT(f) FROM Friendship f WHERE f.status = :status AND (f.requester.id = :userId OR f.addressee.id = :userId)")
    long countOfUser(@Param("userId") Long userId, @Param("status") FriendshipStatus status);
}
