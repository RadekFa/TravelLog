package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.User; // Import entity
import org.springframework.data.domain.Page; // Objekt reprezentující jednu stránku výsledků
import org.springframework.data.domain.Pageable; // Objekt definující parametry stránkování (page, size, sort)
import org.springframework.data.jpa.repository.JpaRepository; // Poskytuje předpřipravené CRUD metody
import org.springframework.data.jpa.repository.Query; // Umožňuje psát vlastní JPQL/SQL dotazy
import org.springframework.data.repository.query.Param; // Pojmenované parametry dotazu

import java.time.LocalDateTime; // Datum a čas registrace
import java.util.List; // Rozhraní pro seznam
import java.util.Optional; // Kontejner, který řeší situace, kdy databázový záznam nemusí existovat

// Rozhraní dědí od JpaRepository, takže automaticky získává metody jako save(), findAll(), deleteById()
public interface UserRepository extends JpaRepository<User, Long> {

    // Vyhledá uživatele podle emailu (Optional zamezí NullPointerException)
    Optional<User> findByEmail(String email);

    // Vyhledá seznam uživatelů, jejichž jméno NEBO email obsahuje hledaný řetězec (nezáleží na velikosti písmen)
    List<User> findByFullNameContainingIgnoreCaseOrEmailContainingIgnoreCase(String fullName, String email);

    // Nová metoda pro stránkování (dělá to stejné jako metoda nad ní, ale vrací objekt Page na základě parametru Pageable)
    Page<User> findByFullNameContainingIgnoreCaseOrEmailContainingIgnoreCase(String fullName, String email, Pageable pageable);

    // Počet uživatelů zaregistrovaných od daného okamžiku (statistiky administrace)
    long countByCreatedAtAfter(LocalDateTime since);

    // zablokované účty se nepřihlásí a jejich token neplatí (kontroluje JwtAuthenticationFilter)
    boolean existsByEmailAndBlockedAtIsNotNull(String email);

    long countByBlockedAtIsNotNull();

    // seznam uživatelů pro administraci: hledání ve jménu, přezdívce i e-mailu a filtr stavu (all, blocked, admins)
    @Query("SELECT u FROM User u WHERE (:query = '' OR LOWER(u.username) LIKE LOWER(CONCAT('%', :query, '%')) " +
           "OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(u.email) LIKE LOWER(CONCAT('%', :query, '%'))) " +
           "AND (:status = 'all' OR (:status = 'blocked' AND u.blockedAt IS NOT NULL) OR (:status = 'admins' AND u.role = 'ROLE_ADMIN')) " +
           "ORDER BY u.createdAt DESC")
    Page<User> adminSearch(@Param("query") String query, @Param("status") String status, Pageable pageable);

    // registrace po dnech: [datum, počet]
    @Query("SELECT CAST(u.createdAt AS LocalDate), COUNT(u) FROM User u WHERE u.createdAt >= :since GROUP BY CAST(u.createdAt AS LocalDate)")
    List<Object[]> countDailyRegistrations(@Param("since") LocalDateTime since);

    // Kontrola obsazeného uživatelského jména při registraci a úpravě profilu
    boolean existsByUsernameIgnoreCase(String username);

    // Hledání cestovatelů podle uživatelského jména nebo celého jména (e-mail se ostatním neukazuje ani neprohledává)
    // hledají se všichni cestovatelé včetně administrátorů, jen zablokované účty jsou skryté
    @Query("SELECT u FROM User u WHERE u.id <> :selfId AND u.blockedAt IS NULL AND " +
           "(LOWER(u.username) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :query, '%'))) " +
           "ORDER BY u.username")
    List<User> searchTravelers(@Param("query") String query, @Param("selfId") Long selfId, Pageable pageable);

    @Query("SELECT COUNT(uvc) FROM UserVisitedCountry uvc") // Vlastní JPQL dotaz pro spočítání všech záznamů v tabulce navštívených zemí
    long countTotalVisits(); // Metoda vrátí celkový počet

    // Agregační JPQL dotaz: Seskupí uživatele podle roku registrace a spočítá, kolik jich v daném roce přibylo
    @Query("SELECT YEAR(u.createdAt), COUNT(u) FROM User u GROUP BY YEAR(u.createdAt) ORDER BY YEAR(u.createdAt) ASC")
    List<Object[]> countUsersByYear(); // Vrací list polí objektů (první prvek pole je rok, druhý prvek je počet)

    // Agregační JPQL dotaz: Vyextrahuje rok z data příjezdu a spočítá návštěvy zemí po letech, seřazeno vzestupně
    @Query("SELECT YEAR(uvc.arrivalDate), COUNT(uvc) FROM UserVisitedCountry uvc GROUP BY YEAR(uvc.arrivalDate) ORDER BY YEAR(uvc.arrivalDate) ASC")
    List<Object[]> countVisitsByYear(); // Vrací výsledek podobně jako předchozí metoda
}