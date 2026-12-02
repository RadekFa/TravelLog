package cz.upa.travellogbackend.service;

import java.util.Set;
import java.util.HashSet;
import cz.upa.travellogbackend.repository.UserBlockRepository;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.model.Follow;
import cz.upa.travellogbackend.model.FollowStatus;
import cz.upa.travellogbackend.model.ProfileVisibility;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserSetting;
import cz.upa.travellogbackend.repository.FollowRepository;
import cz.upa.travellogbackend.repository.UserSettingRepository;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.springframework.stereotype.Component;

import java.util.Collection;
import java.util.HashMap;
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

    private final FollowRepository followRepository;
    private final UserSettingRepository settingRepository;
    private final FileUrlSigner signer;
    private final UserBlockRepository blockRepository;

    public PeopleMapper(FollowRepository followRepository, UserSettingRepository settingRepository,
                        FileUrlSigner signer, UserBlockRepository blockRepository) {
        this.followRepository = followRepository;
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

    // vztah z pohledu viewera: jeho sledování druhého (outgoing) a sledování druhého jím (incoming); null = žádné
    public record Relation(FollowStatus outgoing, FollowStatus incoming) {
        public boolean approvedFollower() { return outgoing == FollowStatus.APPROVED; }
        public boolean friends() { return outgoing == FollowStatus.APPROVED && incoming == FollowStatus.APPROVED; }
    }

    private static final Relation NO_RELATION = new Relation(null, null);

    public PersonDto toPerson(User viewer, User user) {
        return toPeople(viewer, List.of(user)).get(0);
    }

    public List<PersonDto> toPeople(User viewer, Collection<User> users) {
        Map<Long, Relation> relations = relationsOf(viewer);
        Map<Long, UserSetting> settings = settingsOf(users);
        Set<Long> blockedByMe = new HashSet<>(blockRepository.findBlockedIds(viewer.getId()));
        Set<Long> blockingMe = new HashSet<>(blockRepository.findBlockerIds(viewer.getId()));
        return users.stream()
                .map(user -> toPerson(viewer, user, relations.getOrDefault(user.getId(), NO_RELATION), settings.get(user.getId()),
                        blockedByMe.contains(user.getId()), blockingMe.contains(user.getId())))
                .toList();
    }

    // smí viewer vidět profil (mapu, statistiky, cesty) uživatele owner?
    public boolean canView(User viewer, User owner) {
        if (!viewer.getId().equals(owner.getId()) && isBlockedBetween(viewer, owner)) {
            return false;
        }
        FollowStatus outgoing = followRepository.findByFollowerIdAndFollowedId(viewer.getId(), owner.getId())
                .map(Follow::getStatus).orElse(null);
        UserSetting setting = settingRepository.findByUserId(owner.getId()).orElse(null);
        return canView(viewer, owner, new Relation(outgoing, null), setting);
    }

    // vztahy přihlášeného uživatele: id druhého uživatele -> sledování oběma směry
    public Map<Long, Relation> relationsOf(User viewer) {
        Map<Long, FollowStatus> outgoing = new HashMap<>();
        Map<Long, FollowStatus> incoming = new HashMap<>();
        for (Follow f : followRepository.findInvolving(viewer.getId())) {
            if (f.getFollower().getId().equals(viewer.getId())) outgoing.put(f.getFollowed().getId(), f.getStatus());
            else incoming.put(f.getFollower().getId(), f.getStatus());
        }
        Map<Long, Relation> relations = new HashMap<>();
        Set<Long> ids = new HashSet<>(outgoing.keySet());
        ids.addAll(incoming.keySet());
        ids.forEach(id -> relations.put(id, new Relation(outgoing.get(id), incoming.get(id))));
        return relations;
    }

    public Map<Long, UserSetting> settingsOf(Collection<User> users) {
        List<Long> ids = users.stream().map(User::getId).toList();
        return settingRepository.findByUserIdIn(ids).stream()
                .collect(Collectors.toMap(s -> s.getUser().getId(), Function.identity()));
    }

    public boolean canView(User viewer, User owner, Relation relation, UserSetting setting) {
        // uživatel bez uloženého nastavení má výchozí soukromí (soukromý účet)
        ProfileVisibility visibility = setting == null ? ProfileVisibility.FOLLOWERS : setting.getProfileVisibility();
        return visibility.allows(viewer.getId().equals(owner.getId()), relation != null && relation.approvedFollower());
    }

    private PersonDto toPerson(User viewer, User user, Relation relation, UserSetting setting,
                               boolean blockedByMe, boolean blockingMe) {
        boolean visible = !blockedByMe && !blockingMe && canView(viewer, user, relation, setting);
        String avatarUrl = visible && setting != null && setting.getProfilePhotoPath() != null
                ? signer.signedUrl(setting.getProfilePhotoPath())
                : null;
        PersonDto.Relation type = blockedByMe ? PersonDto.Relation.BLOCKED
                : relation.friends() ? PersonDto.Relation.FRIEND
                : relation.outgoing() == FollowStatus.APPROVED ? PersonDto.Relation.FOLLOWING
                : relation.outgoing() == FollowStatus.REQUESTED ? PersonDto.Relation.REQUESTED
                : PersonDto.Relation.NONE;
        PersonDto.FollowState followsMe = blockedByMe || relation.incoming() == null ? PersonDto.FollowState.NONE
                : relation.incoming() == FollowStatus.APPROVED ? PersonDto.FollowState.APPROVED : PersonDto.FollowState.REQUESTED;
        return new PersonDto(user.getId(), user.getUsername(), user.getFullName(), avatarUrl, type, followsMe);
    }
}
