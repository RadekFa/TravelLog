package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.MileTransaction;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/*
repozitář pohybů cestovatelských mílí
*/
public interface MileTransactionRepository extends JpaRepository<MileTransaction, Long> {

    // stav mílí = součet všech pohybů
    @Query("SELECT COALESCE(SUM(t.amount), 0) FROM MileTransaction t WHERE t.user.id = :userId")
    long balanceOf(@Param("userId") Long userId);

    boolean existsByUserIdAndReasonAndRef(Long userId, MileTransaction.Reason reason, String ref);

    // reference pohybů daného druhu (u denní odměny datum, u kola štěstí datum a pořadí točení)
    @Query("SELECT t.ref FROM MileTransaction t WHERE t.user.id = :userId AND t.reason = :reason")
    List<String> findRefs(@Param("userId") Long userId, @Param("reason") MileTransaction.Reason reason);
}
