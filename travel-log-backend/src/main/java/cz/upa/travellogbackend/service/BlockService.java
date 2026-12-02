package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.User;
import cz.upa.travellogbackend.model.UserBlock;
import cz.upa.travellogbackend.repository.FriendshipRepository;
import cz.upa.travellogbackend.repository.UserBlockRepository;
import cz.upa.travellogbackend.repository.UserRepository;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

/*
blokování jiných uživatelů
zablokování zruší přátelství i čekající žádosti mezi oběma uživateli; skrývání obsahu zajišťuje PeopleMapper
*/
@Service
public class BlockService {

    private static final Logger logger = LoggerFactory.getLogger(BlockService.class);

    private final UserBlockRepository blockRepository;
    private final UserRepository userRepository;
    private final FriendshipRepository friendshipRepository;
    private final PeopleMapper people;
    private final AchievementService achievementService;
    private final cz.upa.travellogbackend.repository.TripCompanionRepository companionRepository;

    public BlockService(UserBlockRepository blockRepository, UserRepository userRepository,
                        FriendshipRepository friendshipRepository, PeopleMapper people, AchievementService achievementService,
                        cz.upa.travellogbackend.repository.TripCompanionRepository companionRepository) {
        this.blockRepository = blockRepository;
        this.userRepository = userRepository;
        this.friendshipRepository = friendshipRepository;
        this.people = people;
        this.achievementService = achievementService;
        this.companionRepository = companionRepository;
    }

    @Transactional(readOnly = true)
    public List<PersonDto> getBlocked(String email) {
        User me = findUser(email);
        return people.toPeople(me, blockRepository.findByBlocker(me.getId()).stream().map(UserBlock::getBlocked).toList());
    }

    @Transactional
    public PersonDto block(String email, Long userId) {
        User me = findUser(email);
        if (me.getId().equals(userId)) {
            throw new IllegalArgumentException("You cannot block yourself");
        }
        User target = userRepository.findById(userId).orElseThrow(() -> new NotFoundException("User not found"));
        if (blockRepository.findByBlockerIdAndBlockedId(me.getId(), target.getId()).isEmpty()) {
            blockRepository.save(new UserBlock(me, target));
            // označení spolucestujících mezi nimi zmizí
            companionRepository.deleteBetween(me.getId(), target.getId());
            friendshipRepository.findBetween(me.getId(), target.getId()).ifPresent(friendship -> {
                friendshipRepository.delete(friendship);
                friendshipRepository.flush();
                // počet přátel se promítá do úspěchů obou stran
                achievementService.syncAchievements(me);
                achievementService.syncAchievements(target);
            });
            logger.info("User {} blocked user {}", me.getId(), target.getId());
        }
        return people.toPerson(me, target);
    }

    @Transactional
    public PersonDto unblock(String email, Long userId) {
        User me = findUser(email);
        User target = userRepository.findById(userId).orElseThrow(() -> new NotFoundException("User not found"));
        blockRepository.findByBlockerIdAndBlockedId(me.getId(), target.getId()).ifPresent(block -> {
            blockRepository.delete(block);
            blockRepository.flush();
            logger.info("User {} unblocked user {}", me.getId(), target.getId());
        });
        return people.toPerson(me, target);
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }
}
