package cz.upa.travellogbackend.service;

import java.util.Set;
import java.util.HashSet;
import cz.upa.travellogbackend.repository.UserBlockRepository;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.model.Friendship;
import cz.upa.travellogbackend.model.FriendshipStatus;
import cz.upa.travellogbackend.model.ProfileVisibility;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserSetting;
import cz.upa.travellogbackend.repository.FriendshipRepository;
import cz.upa.travellogbackend.repository.UserSettingRepository;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.List;
import java.util.Map;
import java.util.function.Function;
import java.util.stream.Collectors;

/*
převod ostatních uživatelů na PersonDto z pohledu přihlášeného uživatele (viewer)
jediné místo, kde se uplatňuje nastavení soukromí: rozhoduje, zda viewer smí vidět profil a avatar
nastavení a vztahy načítá hromadně, aby seznam lidí nevyžadoval dotaz na každého uživatele zvlášť
*/
@Component
public class PeopleMapper {

    private final FriendshipRepository friendshipRepository;
    private final UserSettingRepository settingRepository;
    private final FileUrlSigner signer;
    private final UserBlockRepository blockRepository;

    public PeopleMapper(FriendshipRepository friendshipRepository, UserSettingRepository settingRepository,
                        FileUrlSigner signer, UserBlockRepository blockRepository) {
        this.friendshipRepository = friendshipRepository;
        this.settingRepository = settingRepository;
        this.signer = signer;
        this.blockRepository = blockRepository;
    }

    // uživatelé, které viewer zablokoval, a ti, kdo zablokovali jeho (navzájem se nevidí)
    public Set<Long> hiddenFrom(User viewer) {
        Set<Long> hidden = new HashSet<>(blockRepository.findBlockedIds(viewer.getId()));
        hidden.addAll(blockRepository.findBlockerIds(viewer.getId()));
        return hidden;
    }

    // koho viewer sám zablokoval
    public Set<Long> blockedBy(User viewer) {
        return new HashSet<>(blockRepository.findBlockedIds(viewer.getId()));
    }

    public boolean isBlockedBetween(User a, User b) {
        return blockRepository.existsBetween(a.getId(), b.getId());
    }

    public PersonDto toPerson(User viewer, User user) {
        return toPeople(viewer, List.of(user)).get(0);
    }

    public List<PersonDto> toPeople(User viewer, Collection<User> users) {
        Map<Long, Friendship> relations = relationsOf(viewer);
        Map<Long, UserSetting> settings = settingsOf(users);
        Set<Long> blockedByMe = new HashSet<>(blockRepository.findBlockedIds(viewer.getId()));
        Set<Long> blockingMe = new HashSet<>(blockRepository.findBlockerIds(viewer.getId()));
        return users.stream()
                .map(user -> toPerson(viewer, user, relations.get(user.getId()), settings.get(user.getId()),
                        blockedByMe.contains(user.getId()), blockingMe.contains(user.getId())))
                .toList();
    }

    // smí viewer vidět profil (mapu, statistiky, cesty) uživatele owner?
    public boolean canView(User viewer, User owner) {
        if (!viewer.getId().equals(owner.getId()) && isBlockedBetween(viewer, owner)) {
            return false;
        }
        Friendship relation = friendshipRepository.findBetween(viewer.getId(), owner.getId()).orElse(null);
        UserSetting setting = settingRepository.findByUserId(owner.getId()).orElse(null);
        return canView(viewer, owner, relation, setting);
    }

    // vztahy přihlášeného uživatele: id druhého uživatele -> vztah
    public Map<Long, Friendship> relationsOf(User viewer) {
        return friendshipRepository.findAllInvolving(viewer.getId()).stream()
                .collect(Collectors.toMap(f -> f.otherThan(viewer).getId(), Function.identity()));
    }

    public Map<Long, UserSetting> settingsOf(Collection<User> users) {
        List<Long> ids = users.stream().map(User::getId).toList();
        return settingRepository.findByUserIdIn(ids).stream()
                .collect(Collectors.toMap(s -> s.getUser().getId(), Function.identity()));
    }

    public boolean canView(User viewer, User owner, Friendship relation, UserSetting setting) {
        // uživatel bez uloženého nastavení má výchozí soukromí (jen přátelé)
        ProfileVisibility visibility = setting == null ? ProfileVisibility.FRIENDS : setting.getProfileVisibility();
        boolean areFriends = relation != null && relation.getStatus() == FriendshipStatus.ACCEPTED;
        return visibility.allows(viewer.getId().equals(owner.getId()), areFriends);
    }

    private PersonDto toPerson(User viewer, User user, Friendship relation, UserSetting setting,
                               boolean blockedByMe, boolean blockingMe) {
        boolean visible = !blockedByMe && !blockingMe && canView(viewer, user, relation, setting);
        String avatarUrl = visible && setting != null && setting.getProfilePhotoPath() != null
                ? signer.signedUrl(setting.getProfilePhotoPath())
                : null;

        PersonDto.Relation type = PersonDto.Relation.NONE;
        Long requestId = null;
        if (relation != null) {
            if (relation.getStatus() == FriendshipStatus.ACCEPTED) {
                type = PersonDto.Relation.FRIEND;
            } else {
                requestId = relation.getId();
                type = relation.getRequester().getId().equals(viewer.getId())
                        ? PersonDto.Relation.REQUEST_SENT
                        : PersonDto.Relation.REQUEST_RECEIVED;
            }
        }
        if (blockedByMe) {
            type = PersonDto.Relation.BLOCKED;
            requestId = null;
        }
        return new PersonDto(user.getId(), user.getUsername(), user.getFullName(), avatarUrl, type, requestId);
    }
}
