package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.LoginEvent;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDateTime;
import java.util.Collection;
import java.util.List;

/*
repozitář historie přihlášení pro administraci
*/
public interface LoginEventRepository extends JpaRepository<LoginEvent, Long> {

    // všechna přihlášení od nejnovějších, volitelně jen jednoho uživatele nebo jen neúspěšná
    @Query(value = "SELECT e FROM LoginEvent e JOIN FETCH e.user u " +
                   "WHERE (:userId IS NULL OR u.id = :userId) AND (:failedOnly = false OR e.outcome <> cz.upa.travellogbackend.model.LoginEvent.Outcome.SUCCESS) " +
                   "ORDER BY e.createdAt DESC",
           countQuery = "SELECT COUNT(e) FROM LoginEvent e WHERE (:userId IS NULL OR e.user.id = :userId) " +
                        "AND (:failedOnly = false OR e.outcome <> cz.upa.travellogbackend.model.LoginEvent.Outcome.SUCCESS)")
    Page<LoginEvent> search(@Param("userId") Long userId, @Param("failedOnly") boolean failedOnly, Pageable pageable);

    // počet různých uživatelů s úspěšným přihlášením od daného okamžiku
    @Query("SELECT COUNT(DISTINCT e.user.id) FROM LoginEvent e WHERE e.outcome = cz.upa.travellogbackend.model.LoginEvent.Outcome.SUCCESS AND e.createdAt >= :since")
    long countActiveUsersSince(@Param("since") LocalDateTime since);

    // počet neúspěšných pokusů od daného okamžiku
    @Query("SELECT COUNT(e) FROM LoginEvent e WHERE e.outcome <> cz.upa.travellogbackend.model.LoginEvent.Outcome.SUCCESS AND e.createdAt >= :since")
    long countFailedSince(@Param("since") LocalDateTime since);

    // přihlášení po dnech: [datum, počet různých uživatelů]
    @Query("SELECT CAST(e.createdAt AS LocalDate), COUNT(DISTINCT e.user.id) FROM LoginEvent e " +
           "WHERE e.outcome = cz.upa.travellogbackend.model.LoginEvent.Outcome.SUCCESS AND e.createdAt >= :since " +
           "GROUP BY CAST(e.createdAt AS LocalDate)")
    List<Object[]> countDailyActiveUsers(@Param("since") LocalDateTime since);

    // poslední úspěšné přihlášení vybraných uživatelů: [id uživatele, okamžik]
    @Query("SELECT e.user.id, MAX(e.createdAt) FROM LoginEvent e WHERE e.outcome = cz.upa.travellogbackend.model.LoginEvent.Outcome.SUCCESS " +
           "AND e.user.id IN :userIds GROUP BY e.user.id")
    List<Object[]> findLastLogins(@Param("userIds") Collection<Long> userIds);

    @Modifying
    @Query("DELETE FROM LoginEvent e WHERE e.createdAt < :before")
    int deleteOlderThan(@Param("before") LocalDateTime before);
}
