package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.RewardPurchase;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

/*
repozitář zakoupených odměn
*/
public interface RewardPurchaseRepository extends JpaRepository<RewardPurchase, Long> {

    List<RewardPurchase> findByUserIdOrderByCreatedAtDesc(Long userId);

    // extra točení koupená dnes
    long countByUserIdAndRewardCodeAndCreatedAtGreaterThanEqual(Long userId, String rewardCode, LocalDateTime from);
}
