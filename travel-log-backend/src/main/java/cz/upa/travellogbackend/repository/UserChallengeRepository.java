package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.UserChallenge;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/*
splněné výzvy uživatele (body a série týdnů)
*/
public interface UserChallengeRepository extends JpaRepository<UserChallenge, Long> {

    List<UserChallenge> findByUserId(Long userId);

    long countByUserId(Long userId);

    // počet splněných výzev vybraných uživatelů: [id uživatele, počet]
    @Query("SELECT c.user.id, COUNT(c) FROM UserChallenge c WHERE c.user.id IN :userIds GROUP BY c.user.id")
    List<Object[]> countByUserIds(@Param("userIds") Collection<Long> userIds);
}
