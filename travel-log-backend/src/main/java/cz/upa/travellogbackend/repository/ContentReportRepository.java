package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.ContentReport;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

/*
repozitář nahlášeného obsahu
*/
public interface ContentReportRepository extends JpaRepository<ContentReport, Long> {

    boolean existsByReporterIdAndTargetTypeAndTargetId(Long reporterId, ContentReport.TargetType targetType, Long targetId);

    // nevyřízená nahlášení (fronta administrátora); u zprávy cesta chybí, proto LEFT JOIN
    @Query("SELECT r FROM ContentReport r JOIN FETCH r.owner LEFT JOIN FETCH r.trip t LEFT JOIN FETCH t.country"
            + " WHERE r.resolvedAt IS NULL ORDER BY r.createdAt DESC")
    List<ContentReport> findOpen();

    // nedávno vyřízená nahlášení (historie)
    @Query("SELECT r FROM ContentReport r JOIN FETCH r.owner LEFT JOIN FETCH r.trip t LEFT JOIN FETCH t.country"
            + " WHERE r.resolvedAt IS NOT NULL ORDER BY r.resolvedAt DESC")
    List<ContentReport> findResolved(Pageable pageable);

    List<ContentReport> findByTargetTypeAndTargetIdAndResolvedAtIsNull(ContentReport.TargetType targetType, Long targetId);

    // obsah autora, který moderátor odebral (upozornění autorovi)
    @Query("SELECT r FROM ContentReport r LEFT JOIN FETCH r.trip t LEFT JOIN FETCH t.country"
            + " WHERE r.owner.id = :ownerId AND r.resolution = cz.upa.travellogbackend.model.ContentReport.Resolution.REMOVED"
            + " ORDER BY r.resolvedAt DESC")
    List<ContentReport> findRemovedOf(@Param("ownerId") Long ownerId, Pageable pageable);
}
