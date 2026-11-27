package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.PlannedRoute;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

/*
repozitář plánovaných tras; uživatel vidí jen své vlastní trasy
*/
public interface PlannedRouteRepository extends JpaRepository<PlannedRoute, Long> {
    List<PlannedRoute> findByUserIdOrderByCreatedAtDesc(Long userId);

    long countByCompletedAtIsNotNull();
    long countByUserIdAndCompletedAtIsNotNull(Long userId);
}
