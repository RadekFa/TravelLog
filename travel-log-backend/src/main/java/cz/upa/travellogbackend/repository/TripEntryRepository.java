package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.TripEntry;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/*
repozitář zápisků deníku pro souhrnné statistiky (body za deník a města)
zápisky samotné se načítají a mění přes cestu (DiaryService)
*/
public interface TripEntryRepository extends JpaRepository<TripEntry, Long> {

    // počet zápisků vybraných uživatelů: [id uživatele, počet]
    @Query("SELECT e.visit.user.id, COUNT(e) FROM TripEntry e WHERE e.visit.user.id IN :userIds GROUP BY e.visit.user.id")
    List<Object[]> countByUserIds(@Param("userIds") Collection<Long> userIds);

    // počet různých měst (název místa ve státě bez ohledu na velikost písmen): [id uživatele, počet]
    @Query("SELECT e.visit.user.id, COUNT(DISTINCT CONCAT(e.visit.country.isoCode, ':', LOWER(e.placeName))) FROM TripEntry e " +
           "WHERE e.visit.user.id IN :userIds AND e.placeName IS NOT NULL GROUP BY e.visit.user.id")
    List<Object[]> countCitiesByUserIds(@Param("userIds") Collection<Long> userIds);
}
