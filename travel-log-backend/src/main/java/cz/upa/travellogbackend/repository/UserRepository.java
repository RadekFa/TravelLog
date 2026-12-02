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

    // označení @jméno v komentáři
    Optional<User> findByUsernameIgnoreCase(String username);

    // Hledání cestovatelů podle uživatelského jména nebo celého jména (e-mail se ostatním neukazuje ani neprohledává)
    // hledají se všichni cestovatelé včetně administrátorů, jen zablokované účty jsou skryté
    @Query("SELECT u FROM User u WHERE u.id <> :selfId AND u.blockedAt IS NULL AND " +
           "(LOWER(u.username) LIKE LOWER(CONCAT('%', :query, '%')) OR LOWER(u.fullName) LIKE LOWER(CONCAT('%', :query, '%'))) " +
           "ORDER BY u.username")
    List<User> searchTravelers(@Param("query") String query, @Param("selfId") Long selfId, Pageable pageable);

}