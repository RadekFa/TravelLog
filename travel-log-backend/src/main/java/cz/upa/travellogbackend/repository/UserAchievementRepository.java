package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.UserAchievement;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import org.springframework.stereotype.Repository;

import java.util.List;

/*
repozitář pro evidenci získaných úspěchů uživatelů
spravuje vazební tabulku mezi uživateli a jejich trofejemi
umožňuje načíst všechny získané úspěchy konkrétního uživatele
*/
@Repository
public interface UserAchievementRepository extends JpaRepository<UserAchievement, Long> {
    List<UserAchievement> findByUserId(Long userId);

    // kolik uživatelů má jednotlivé úspěchy (vzácnost): [kód, počet]
    @Query("SELECT ua.achievement.code, COUNT(ua) FROM UserAchievement ua GROUP BY ua.achievement.code")
    List<Object[]> countHoldersByCode();

    // počet získaných úspěchů vybraných uživatelů: [id uživatele, počet]
    @Query("SELECT ua.user.id, COUNT(ua) FROM UserAchievement ua WHERE ua.user.id IN :userIds GROUP BY ua.user.id")
    List<Object[]> countByUserIds(@Param("userIds") Collection<Long> userIds);

    // nejnověji získané úspěchy vybraných uživatelů (přehled aktivity přátel)
    @Query("SELECT ua FROM UserAchievement ua WHERE ua.user.id IN :userIds ORDER BY ua.earnedAt DESC")
    List<UserAchievement> findRecentByUserIds(@Param("userIds") Collection<Long> userIds, Pageable pageable);
}
