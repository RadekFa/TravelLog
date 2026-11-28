package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.PlannedRoute;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.time.LocalDate;

import java.util.List;

/*
repozitář plánovaných tras; uživatel vidí jen své vlastní trasy
*/
public interface PlannedRouteRepository extends JpaRepository<PlannedRoute, Long> {
    List<PlannedRoute> findByUserIdOrderByCreatedAtDesc(Long userId);

    long countByCompletedAtIsNotNull();
    long countByUserIdAndCompletedAtIsNotNull(Long userId);

    // převedené trasy, jejichž všechny zastávky už začaly (naplánovaná trasa se do úspěchů počítá, až proběhne)
    @Query("SELECT COUNT(r) FROM PlannedRoute r WHERE r.user.id = :userId AND r.completedAt IS NOT NULL " +
           "AND NOT EXISTS (SELECT s.id FROM RouteStop s WHERE s.route = r AND s.arrivalDate > :today)")
    long countTravelledRoutes(@Param("userId") Long userId, @Param("today") LocalDate today);
}
