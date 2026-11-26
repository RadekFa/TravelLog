package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.UserAchievement;
import org.springframework.data.jpa.repository.JpaRepository;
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
}
