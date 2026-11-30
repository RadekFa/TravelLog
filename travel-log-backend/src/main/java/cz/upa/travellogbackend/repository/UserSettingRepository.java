package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.UserSetting;
import cz.upa.travellogbackend.model.ActivityAudience;
import cz.upa.travellogbackend.model.ProfileVisibility;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import java.util.Collection;
import java.util.List;
import java.util.Optional;

/*
repozitář pro správu uživatelských nastavení
zajišťuje persistenci preferencí jako jazyk nebo tmavý režim
poskytuje metodu pro bezpečné získání nastavení podle id uživatele
*/
public interface UserSettingRepository extends JpaRepository<UserSetting, Long> {
    Optional<UserSetting> findByUserId(Long userId);

    // nastavení více uživatelů najednou (soukromí a avatary v seznamech lidí)
    List<UserSetting> findByUserIdIn(Collection<Long> userIds);

    // nezablokovaní uživatelé s veřejným profilem, kteří aktivitu sdílí se všemi (přehled Aktivita – Vše)
    @Query("SELECT s FROM UserSetting s WHERE s.activityAudience = :audience AND s.profileVisibility = :visibility "
            + "AND s.user.blockedAt IS NULL AND s.user.id <> :viewerId")
    List<UserSetting> findSharing(Long viewerId, ActivityAudience audience, ProfileVisibility visibility);

    default List<UserSetting> findSharingWithEveryone(Long viewerId) {
        return findSharing(viewerId, ActivityAudience.EVERYONE, ProfileVisibility.PUBLIC);
    }
}