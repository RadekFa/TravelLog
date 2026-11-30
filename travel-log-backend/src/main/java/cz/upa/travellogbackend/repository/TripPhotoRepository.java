package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.TripPhoto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/*
repozitář fotek cest pro administraci (moderace obsahu a statistiky úložiště)
běžní uživatelé k fotkám přistupují přes své cesty (VisitService)
*/
public interface TripPhotoRepository extends JpaRepository<TripPhoto, Long> {

    // nejnovější fotky všech uživatelů pro moderaci
    @Query(value = "SELECT p FROM TripPhoto p JOIN FETCH p.visit v JOIN FETCH v.user JOIN FETCH v.country ORDER BY p.createdAt DESC",
           countQuery = "SELECT COUNT(p) FROM TripPhoto p")
    Page<TripPhoto> findRecent(Pageable pageable);

    long countByVisitUserId(Long userId);

    // počet fotek, nebo videí uživatele podle začátku typu obsahu ("image/", "video/")
    long countByVisitUserIdAndContentTypeStartingWith(Long userId, String contentTypePrefix);

    // počet fotek vybraných uživatelů: [id uživatele, počet]
    // jen fotky – videa mají vlastní úspěchy a body za fotky nedostávají
    @Query("SELECT p.visit.user.id, COUNT(p) FROM TripPhoto p WHERE p.visit.user.id IN :userIds AND p.contentType LIKE 'image/%' GROUP BY p.visit.user.id")
    List<Object[]> countByUserIds(@Param("userIds") Collection<Long> userIds);

    // celkové místo zabrané fotkami v úložišti
    @Query("SELECT COALESCE(SUM(p.sizeBytes), 0) FROM TripPhoto p")
    long sumSizeBytes();
}
