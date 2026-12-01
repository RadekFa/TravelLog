package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.TripComment;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/*
repozitář komentářů u cest
*/
public interface TripCommentRepository extends JpaRepository<TripComment, Long> {

    @Query("SELECT c FROM TripComment c JOIN FETCH c.user WHERE c.visit.id = :visitId ORDER BY c.createdAt ASC, c.id ASC")
    List<TripComment> findByVisitIdOldestFirst(@Param("visitId") Long visitId);

    // komentáře více cest od nejnovějších (náhled vlákna v přehledu Aktivita)
    @Query("SELECT c FROM TripComment c JOIN FETCH c.user WHERE c.visit.id IN :visitIds ORDER BY c.createdAt DESC, c.id DESC")
    List<TripComment> findByVisitIdsNewestFirst(@Param("visitIds") Collection<Long> visitIds);

    @Query("SELECT c.visit.id, COUNT(c) FROM TripComment c WHERE c.visit.id IN :visitIds GROUP BY c.visit.id")
    List<Object[]> countByVisitIds(@Param("visitIds") Collection<Long> visitIds);

    // komentáře, které uživatel napsal k cestám ostatních (úspěch Dobrý kamarád)
    @Query("SELECT COUNT(c) FROM TripComment c WHERE c.user.id = :userId AND c.visit.user.id <> :userId")
    long countWrittenOnOthers(@Param("userId") Long userId);

    // nejnovější odpovědi ostatních na komentáře uživatele (upozornění)
    @Query("SELECT c FROM TripComment c JOIN FETCH c.user JOIN FETCH c.visit v JOIN FETCH v.country " +
           "WHERE c.replyTo.id = :userId AND c.user.id <> :userId ORDER BY c.createdAt DESC")
    List<TripComment> findRecentRepliesTo(@Param("userId") Long userId, Pageable pageable);

    // nejnovější komentáře ostatních k cestám uživatele (upozornění)
    @Query("SELECT c FROM TripComment c JOIN FETCH c.user JOIN FETCH c.visit v JOIN FETCH v.country " +
           "WHERE v.user.id = :ownerId AND c.user.id <> :ownerId ORDER BY c.createdAt DESC")
    List<TripComment> findRecentOnTripsOf(@Param("ownerId") Long ownerId, Pageable pageable);
}
