package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.TripPhoto;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;

/*
repozitář fotek cest pro administraci (moderace obsahu a statistiky úložiště)
běžní uživatelé k fotkám přistupují přes své cesty (VisitService)
*/
public interface TripPhotoRepository extends JpaRepository<TripPhoto, Long> {

    // nejnovější fotky všech uživatelů pro moderaci
    @Query(value = "SELECT p FROM TripPhoto p JOIN FETCH p.visit v JOIN FETCH v.user JOIN FETCH v.country ORDER BY p.createdAt DESC",
           countQuery = "SELECT COUNT(p) FROM TripPhoto p")
    Page<TripPhoto> findRecent(Pageable pageable);

    // celkové místo zabrané fotkami v úložišti
    @Query("SELECT COALESCE(SUM(p.sizeBytes), 0) FROM TripPhoto p")
    long sumSizeBytes();
}
