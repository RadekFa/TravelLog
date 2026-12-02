package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.Follow;
import cz.upa.travellogbackend.model.FollowStatus;
import cz.upa.travellogbackend.model.User;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;

/*
repozitář sledování; přátelé = vzájemné schválené sledování
*/
public interface FollowRepository extends JpaRepository<Follow, Long> {

    Optional<Follow> findByFollowerIdAndFollowedId(Long followerId, Long followedId);

    // všechna sledování, kterých se uživatel účastní (oběma směry)
    @Query("SELECT f FROM Follow f WHERE f.follower.id = :userId OR f.followed.id = :userId")
    List<Follow> findInvolving(@Param("userId") Long userId);

    // kdo uživatele sleduje / žádá o sledování, od nejnovějšího
    @Query("SELECT f FROM Follow f JOIN FETCH f.follower WHERE f.followed.id = :userId AND f.status = :status ORDER BY f.createdAt DESC")
    List<Follow> findFollowersOf(@Param("userId") Long userId, @Param("status") FollowStatus status);

    // koho uživatel sleduje / o sledování koho žádá, od nejnovějšího
    @Query("SELECT f FROM Follow f JOIN FETCH f.followed WHERE f.follower.id = :userId AND f.status = :status ORDER BY f.createdAt DESC")
    List<Follow> findFollowingOf(@Param("userId") Long userId, @Param("status") FollowStatus status);

    // přátelé: koho uživatel schváleně sleduje a kdo zároveň schváleně sleduje jeho
    @Query("SELECT a.followed FROM Follow a WHERE a.follower.id = :userId AND a.status = cz.upa.travellogbackend.model.FollowStatus.APPROVED"
            + " AND EXISTS (SELECT b FROM Follow b WHERE b.follower.id = a.followed.id AND b.followed.id = :userId"
            + " AND b.status = cz.upa.travellogbackend.model.FollowStatus.APPROVED)")
    List<User> findFriendsOf(@Param("userId") Long userId);

    @Query("SELECT COUNT(a) FROM Follow a WHERE a.follower.id = :userId AND a.status = cz.upa.travellogbackend.model.FollowStatus.APPROVED"
            + " AND EXISTS (SELECT b FROM Follow b WHERE b.follower.id = a.followed.id AND b.followed.id = :userId"
            + " AND b.status = cz.upa.travellogbackend.model.FollowStatus.APPROVED)")
    long countFriendsOf(@Param("userId") Long userId);

    long countByFollowedIdAndStatus(Long followedId, FollowStatus status);

    long countByFollowerIdAndStatus(Long followerId, FollowStatus status);

    long countByStatus(FollowStatus status);

    // po zablokování zmizí sledování oběma směry
    @Modifying
    @Query("DELETE FROM Follow f WHERE (f.follower.id = :a AND f.followed.id = :b) OR (f.follower.id = :b AND f.followed.id = :a)")
    void deleteBetween(@Param("a") Long a, @Param("b") Long b);
}
