package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.QuizRound;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

/*
repozitář rozehraných kol kvízu
*/
public interface QuizRoundRepository extends JpaRepository<QuizRound, Long> {

    Optional<QuizRound> findByIdAndUserId(Long id, Long userId);

    // nové kolo nahradí nedohrané (uživatel může mít rozehrané jen jedno)
    @Modifying
    @Query("DELETE FROM QuizRound r WHERE r.user.id = :userId")
    void deleteByUser(@Param("userId") Long userId);
}
