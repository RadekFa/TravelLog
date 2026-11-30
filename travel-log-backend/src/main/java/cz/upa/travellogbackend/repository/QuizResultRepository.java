package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.QuizResult;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

/*
výsledky kvízu: souhrny pro úspěchy a statistiku hráče
*/
public interface QuizResultRepository extends JpaRepository<QuizResult, Long> {

    long countByUserId(Long userId);

    @Query("SELECT COUNT(q) FROM QuizResult q WHERE q.user.id = :userId AND q.score = q.total")
    long countPerfect(@Param("userId") Long userId);

    @Query("SELECT COALESCE(SUM(q.score), 0) FROM QuizResult q WHERE q.user.id = :userId")
    long sumCorrect(@Param("userId") Long userId);

    @Query("SELECT COALESCE(MAX(q.score * 100 / q.total), 0) FROM QuizResult q WHERE q.user.id = :userId")
    int bestPercent(@Param("userId") Long userId);
}
