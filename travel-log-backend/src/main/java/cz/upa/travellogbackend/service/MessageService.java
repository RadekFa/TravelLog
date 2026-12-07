package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.MessageDtos.*;
import cz.upa.travellogbackend.dto.PersonDto;
import cz.upa.travellogbackend.exception.ForbiddenException;
import cz.upa.travellogbackend.exception.NotFoundException;
import cz.upa.travellogbackend.model.*;
import cz.upa.travellogbackend.repository.*;
import cz.upa.travellogbackend.storage.FileStorageService;
import cz.upa.travellogbackend.storage.FileUrlSigner;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.data.domain.PageRequest;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.util.*;
import java.util.function.Function;
import java.util.stream.Collectors;

/*
soukromé zprávy: osobní konverzace a skupiny přátel
- přátelé (vzájemné sledování) si píšou rovnou, ostatním přijde žádost o zprávu, kterou přijmou nebo odmítnou
- mezi zablokovanými psát nejde (konverzace zůstane jen ke čtení)
- skupinu zakládá a rozšiřuje člen o své přátele
- zprávy čte jen účastník konverzace; administrátor uvidí jen zprávu, kterou účastník nahlásil (ReportService)
*/
@Service
public class MessageService {

    private static final Logger logger = LoggerFactory.getLogger(MessageService.class);

    static final int PAGE = 40;
    static final int MAX_GROUP_MEMBERS = 20;
    static final int MAX_NAME = 60;
    // nejvýš tolik obrázků v jedné zprávě
    static final int MAX_IMAGES = 10;
    // délka citovaného textu u odpovědi
    static final int REPLY_PREVIEW = 140;

    private final ConversationRepository conversationRepository;
    private final ConversationMemberRepository memberRepository;
    private final MessageRepository messageRepository;
    private final UserRepository userRepository;
    private final FollowRepository followRepository;
    private final UserVisitedCountryRepository tripRepository;
    private final PeopleMapper people;
    private final MentionService mentionService;
    private final FileStorageService storage;
    private final FileUrlSigner signer;
    private final ChatNotifier notifier;
    private final long maxImageBytes;

    public MessageService(ConversationRepository conversationRepository, ConversationMemberRepository memberRepository,
                          MessageRepository messageRepository, UserRepository userRepository, FollowRepository followRepository,
                          UserVisitedCountryRepository tripRepository, PeopleMapper people, MentionService mentionService,
                          FileStorageService storage, FileUrlSigner signer, ChatNotifier notifier,
                          @Value("${app.storage.max-image-mb}") long maxImageMb) {
        this.conversationRepository = conversationRepository;
        this.memberRepository = memberRepository;
        this.messageRepository = messageRepository;
        this.userRepository = userRepository;
        this.followRepository = followRepository;
        this.tripRepository = tripRepository;
        this.people = people;
        this.mentionService = mentionService;
        this.storage = storage;
        this.signer = signer;
        this.notifier = notifier;
        this.maxImageBytes = maxImageMb * 1024 * 1024;
    }

    // ---------------------------------------------------------------- konverzace

    // moje konverzace; osobní konverzace bez zpráv (jen otevřená) se v seznamu neukazuje
    @Transactional(readOnly = true)
    public List<ConversationDto> list(String email) {
        User me = findUser(email);
        List<ConversationMember> mine = memberRepository.findByUser(me.getId()).stream()
                .filter(m -> m.getConversation().isGroup() || m.getConversation().getLastMessageAt() != null)
                .toList();
        return toDtos(me, mine);
    }

    @Transactional(readOnly = true)
    public ConversationDto get(String email, Long conversationId) {
        User me = findUser(email);
        return toDtos(me, List.of(membership(conversationId, me))).get(0);
    }

    // osobní konverzace s uživatelem – existující, nebo nová (přítel rovnou, ostatním jako žádost o zprávu)
    @Transactional
    public ConversationDto openDirect(String email, Long userId) {
        User me = findUser(email);
        if (me.getId().equals(userId)) throw new IllegalArgumentException("You cannot message yourself");
        User other = findTraveler(userId);
        if (people.isBlockedBetween(me, other)) throw new ForbiddenException("Messaging is not possible");
        Conversation conversation = conversationRepository.findByDirectKey(Conversation.directKey(me.getId(), other.getId()))
                .orElseGet(() -> {
                    Conversation created = conversationRepository.save(Conversation.direct(me, other));
                    memberRepository.save(new ConversationMember(created, me, ConversationMember.Status.ACTIVE));
                    memberRepository.save(new ConversationMember(created, other,
                            friends(me, other) ? ConversationMember.Status.ACTIVE : ConversationMember.Status.REQUEST));
                    logger.info("User {} opened a conversation {} with user {}", me.getId(), created.getId(), other.getId());
                    return created;
                });
        memberRepository.flush();
        return get(email, conversation.getId());
    }

    // skupina přátel (aspoň dva další, nejvýš MAX_GROUP_MEMBERS)
    @Transactional
    public ConversationDto createGroup(String email, GroupRequest request) {
        User me = findUser(email);
        String name = groupName(request.name());
        Set<Long> ids = cleanIds(request.memberIds(), me);
        if (ids.size() < 2) throw new IllegalArgumentException("A group needs at least two other members");
        if (ids.size() > MAX_GROUP_MEMBERS) throw new IllegalArgumentException("Too many members");
        List<User> invited = friendsAmong(me, ids);
        Conversation group = conversationRepository.save(Conversation.group(me, name));
        memberRepository.save(new ConversationMember(group, me, ConversationMember.Status.ACTIVE));
        invited.forEach(user -> memberRepository.save(new ConversationMember(group, user, ConversationMember.Status.ACTIVE)));
        memberRepository.flush();
        invited.forEach(user -> notifier.send(user.getEmail(), ChatEvent.conversation(group.getId())));
        logger.info("User {} created group conversation {} with {} members", me.getId(), group.getId(), invited.size());
        return get(email, group.getId());
    }

    // přidat do skupiny další svoje přátele
    @Transactional
    public ConversationDto addMembers(String email, Long conversationId, MembersRequest request) {
        User me = findUser(email);
        ConversationMember mine = activeMembership(conversationId, me);
        Conversation group = requireGroup(mine.getConversation());
        List<ConversationMember> current = memberRepository.findByConversationIds(List.of(conversationId));
        Set<Long> present = current.stream().map(m -> m.getUser().getId()).collect(Collectors.toSet());
        Set<Long> ids = cleanIds(request.memberIds(), me);
        ids.removeAll(present);
        if (ids.isEmpty()) throw new IllegalArgumentException("No new members");
        if (present.size() + ids.size() > MAX_GROUP_MEMBERS + 1) throw new IllegalArgumentException("Too many members");
        List<User> added = friendsAmong(me, ids);
        added.forEach(user -> memberRepository.save(new ConversationMember(group, user, ConversationMember.Status.ACTIVE)));
        memberRepository.flush();
        current.forEach(m -> notifier.send(m.getUser().getEmail(), ChatEvent.conversation(conversationId)));
        added.forEach(user -> notifier.send(user.getEmail(), ChatEvent.conversation(conversationId)));
        return get(email, conversationId);
    }

    @Transactional
    public ConversationDto rename(String email, Long conversationId, RenameRequest request) {
        User me = findUser(email);
        Conversation group = requireGroup(activeMembership(conversationId, me).getConversation());
        group.setName(groupName(request.name()));
        notifyMembers(conversationId, ChatEvent.conversation(conversationId));
        return get(email, conversationId);
    }

    // odejít ze skupiny; když v ní nikdo nezůstane, zanikne i se zprávami a obrázky
    @Transactional
    public void leave(String email, Long conversationId) {
        User me = findUser(email);
        ConversationMember mine = membership(conversationId, me);
        requireGroup(mine.getConversation());
        memberRepository.delete(mine);
        memberRepository.flush();
        if (memberRepository.countByConversationId(conversationId) == 0) {
            deleteConversation(conversationId);
        } else {
            notifyMembers(conversationId, ChatEvent.conversation(conversationId));
        }
        notifier.send(me.getEmail(), ChatEvent.removed(conversationId));
    }

    // přijmout žádost o zprávu – od té chvíle mohu odpovídat
    @Transactional
    public ConversationDto accept(String email, Long conversationId) {
        User me = findUser(email);
        ConversationMember mine = membership(conversationId, me);
        if (!mine.isActive()) {
            mine.accept();
            notifyMembers(conversationId, ChatEvent.conversation(conversationId));
        }
        return get(email, conversationId);
    }

    // odmítnout žádost o zprávu – konverzace zanikne celá (i u odesílatele)
    @Transactional
    public void decline(String email, Long conversationId) {
        User me = findUser(email);
        ConversationMember mine = membership(conversationId, me);
        if (mine.isActive()) throw new IllegalArgumentException("There is no request to decline");
        List<String> emails = memberRepository.findByConversationIds(List.of(conversationId)).stream()
                .map(m -> m.getUser().getEmail()).toList();
        deleteConversation(conversationId);
        emails.forEach(e -> notifier.send(e, ChatEvent.removed(conversationId)));
        logger.info("User {} declined message request {}", me.getId(), conversationId);
    }

    // ---------------------------------------------------------------- zprávy

    // zprávy od nejstarší po nejnovější; before = id zprávy, před kterou se dočítají starší
    @Transactional(readOnly = true)
    public MessagesPage messages(String email, Long conversationId, Long before) {
        User me = findUser(email);
        membership(conversationId, me);
        List<Message> page = new ArrayList<>(messageRepository.findPage(conversationId, before, PageRequest.of(0, PAGE + 1)));
        boolean hasMore = page.size() > PAGE;
        if (hasMore) page = page.subList(0, PAGE);
        Collections.reverse(page);
        return new MessagesPage(page.stream().map(m -> toMessage(me, m)).toList(), hasMore);
    }

    @Transactional
    public MessageDto send(String email, Long conversationId, String body, List<MultipartFile> images, Long tripId,
                           Long replyToId) {
        User me = findUser(email);
        ConversationMember mine = membership(conversationId, me);
        List<ConversationMember> all = requireCanWrite(mine, me);
        Conversation conversation = mine.getConversation();
        List<ConversationMember> others = all.stream().filter(m -> !m.getUser().getId().equals(me.getId())).toList();
        Message replyTo = replyToId == null ? null : messageIn(conversationId, replyToId);
        if (replyTo != null && replyTo.isDeleted()) throw new IllegalArgumentException("Cannot reply to a deleted message");

        String text = body == null || body.isBlank() ? null : body.strip();
        if (text != null && text.length() > Message.MAX_LENGTH) throw new IllegalArgumentException("Message is too long");
        UserVisitedCountry trip = tripId == null ? null : tripRepository.findById(tripId)
                .filter(t -> mentionService.canSee(me, t))
                .orElseThrow(() -> new NotFoundException("Trip not found"));
        List<MultipartFile> files = images == null ? List.of() : images.stream().filter(f -> f != null && !f.isEmpty()).toList();
        if (files.size() > MAX_IMAGES) throw new IllegalArgumentException("Too many images");
        if (files.stream().anyMatch(f -> f.getSize() > maxImageBytes)) throw new IllegalArgumentException("Image is too large");
        if (text == null && files.isEmpty() && trip == null) throw new IllegalArgumentException("Message is empty");
        // soubory se při neúspěchu transakce zase smažou (úložiště)
        List<String> imagePaths = files.stream().map(f -> storage.storeImage(f, directory(conversationId)).path()).toList();

        Message message = messageRepository.save(new Message(conversation, me, text, imagePaths, trip, replyTo));
        conversation.setLastMessageAt(message.getCreatedAt());
        mine.markRead(message.getId());
        // přátelé si píšou bez žádosti – když se mezitím stali přáteli, žádost se přijme sama
        if (!conversation.isGroup()) {
            others.stream().filter(m -> !m.isActive() && friends(me, m.getUser())).forEach(ConversationMember::accept);
        }
        // každý účastník dostane zprávu ze svého pohledu (náhled cesty podle jeho oprávnění); já kvůli dalším zařízením
        all.forEach(m -> notifier.send(m.getUser().getEmail(), ChatEvent.message(toMessage(m.getUser(), message))));
        return toMessage(me, message);
    }

    // reakce na zprávu (každý účastník jednu, další reakce tu předchozí nahradí); ostatní ji uvidí hned
    @Transactional
    public MessageDto react(String email, Long conversationId, Long messageId, String reaction) {
        User me = findUser(email);
        requireCanWrite(membership(conversationId, me), me);
        if (reaction == null || !MessageReaction.CODES.contains(reaction)) throw new IllegalArgumentException("Unknown reaction");
        Message message = messageIn(conversationId, messageId);
        if (message.isDeleted()) throw new IllegalArgumentException("Message was deleted");
        message.react(me, reaction);
        notifyUpdated(message);
        return toMessage(me, message);
    }

    @Transactional
    public MessageDto unreact(String email, Long conversationId, Long messageId) {
        User me = findUser(email);
        membership(conversationId, me);
        Message message = messageIn(conversationId, messageId);
        if (message.unreact(me)) notifyUpdated(message);
        return toMessage(me, message);
    }

    // smazání vlastní zprávy: obsah i obrázky zmizí u všech, v konverzaci zůstane „Zpráva byla smazána“
    @Transactional
    public void delete(String email, Long conversationId, Long messageId) {
        User me = findUser(email);
        membership(conversationId, me);
        Message message = messageIn(conversationId, messageId);
        if (!message.getSender().getId().equals(me.getId())) throw new ForbiddenException("Only the sender can delete a message");
        if (message.isDeleted()) return;
        message.delete().forEach(storage::deleteAfterCommit);
        notifyUpdated(message);
        logger.info("User {} deleted message {}", me.getId(), messageId);
    }

    // odebrání nahlášené zprávy administrátorem: zmizí u všech stejně jako při smazání odesílatelem; vrací, jestli ještě existovala
    @Transactional
    public boolean removeReported(Long messageId) {
        Message message = messageRepository.findById(messageId).orElse(null);
        if (message == null || message.isDeleted()) return false;
        message.delete().forEach(storage::deleteAfterCommit);
        notifyUpdated(message);
        logger.info("Moderator removed reported message {}", messageId);
        return true;
    }

    // dočetl(a) jsem konverzaci po zadanou zprávu – ostatní uvidí „Přečteno“
    @Transactional
    public void markRead(String email, Long conversationId, Long messageId) {
        User me = findUser(email);
        ConversationMember mine = membership(conversationId, me);
        Message message = messageIn(conversationId, messageId);
        if (mine.markRead(message.getId())) {
            notifyMembers(conversationId, ChatEvent.read(conversationId, me.getId(), message.getId()));
        }
    }

    // „píše…“ – jen přeposlání ostatním účastníkům, nic se neukládá
    @Transactional(readOnly = true)
    public void typing(String email, Long conversationId) {
        User me = findUser(email);
        if (!membership(conversationId, me).isActive()) return;
        memberRepository.findByConversationIds(List.of(conversationId)).stream()
                .filter(m -> !m.getUser().getId().equals(me.getId()))
                .forEach(m -> notifier.send(m.getUser().getEmail(), ChatEvent.typing(conversationId, me.getId())));
    }

    // odznaky v menu: nepřečtené zprávy v mých konverzacích a čekající žádosti o zprávu
    @Transactional(readOnly = true)
    public UnreadCounts unread(String email) {
        User me = findUser(email);
        Set<Long> active = memberRepository.findByUser(me.getId()).stream()
                .filter(ConversationMember::isActive).map(m -> m.getConversation().getId()).collect(Collectors.toSet());
        long messages = unreadByConversation(me).entrySet().stream()
                .filter(e -> active.contains(e.getKey())).mapToLong(Map.Entry::getValue).sum();
        return new UnreadCounts(messages, memberRepository.countRequests(me.getId()));
    }

    // ---------------------------------------------------------------- převody

    private List<ConversationDto> toDtos(User me, List<ConversationMember> mine) {
        if (mine.isEmpty()) return List.of();
        List<Long> ids = mine.stream().map(m -> m.getConversation().getId()).toList();
        Map<Long, List<ConversationMember>> membersOf = memberRepository.findByConversationIds(ids).stream()
                .collect(Collectors.groupingBy(m -> m.getConversation().getId()));
        Map<Long, Message> last = messageRepository.findLastOf(ids).stream()
                .collect(Collectors.toMap(m -> m.getConversation().getId(), Function.identity()));
        Map<Long, Long> unread = unreadByConversation(me);
        Set<Long> hidden = people.hiddenFrom(me);
        List<User> others = membersOf.values().stream().flatMap(List::stream).map(ConversationMember::getUser)
                .filter(u -> !u.getId().equals(me.getId())).distinct().toList();
        Map<Long, PersonDto> persons = people.toPeople(me, others).stream()
                .collect(Collectors.toMap(PersonDto::id, Function.identity(), (a, b) -> a));

        return mine.stream().map(membership -> {
            Conversation conversation = membership.getConversation();
            List<ConversationMember> rest = membersOf.getOrDefault(conversation.getId(), List.of()).stream()
                    .filter(m -> !m.getUser().getId().equals(me.getId())).toList();
            boolean pending = !conversation.isGroup() && rest.stream().anyMatch(m -> !m.isActive());
            boolean blocked = !conversation.isGroup()
                    && rest.stream().anyMatch(m -> m.getUser().isBlocked() || hidden.contains(m.getUser().getId()));
            boolean canSend = membership.isActive() && !blocked && !rest.isEmpty();
            List<MemberDto> members = rest.stream()
                    .map(m -> new MemberDto(persons.get(m.getUser().getId()), m.getStatus(), m.getLastReadId())).toList();
            Message lastMessage = last.get(conversation.getId());
            return new ConversationDto(conversation.getId(), conversation.getType(), conversation.getName(),
                    conversation.getCreatedBy() == null ? null : conversation.getCreatedBy().getId(),
                    membership.getStatus(), pending, canSend, members,
                    lastMessage == null ? null : toMessage(me, lastMessage),
                    unread.getOrDefault(conversation.getId(), 0L), membership.getLastReadId());
        }).toList();
    }

    private MessageDto toMessage(User viewer, Message message) {
        List<String> imageUrls = message.getImages().stream().map(image -> signer.signedUrl(image.getImagePath())).toList();
        UserVisitedCountry trip = message.getTrip();
        TripPreview preview = null;
        boolean unavailable = false;
        if (trip != null) {
            if (mentionService.canSee(viewer, trip)) {
                String cover = trip.getPhotos().stream()
                        .filter(p -> p.getContentType() == null || p.getContentType().startsWith("image/"))
                        .findFirst().map(p -> signer.signedUrl(p.getFilePath())).orElse(null);
                preview = new TripPreview(trip.getId(), trip.getCountry().getIsoCode(), trip.getArrivalDate(),
                        trip.getDepartureDate(), cover, people.toPerson(viewer, trip.getUser()));
            } else {
                unavailable = true;
            }
        }
        Message replyTo = message.getReplyTo();
        ReplyPreview reply = replyTo == null ? null : new ReplyPreview(replyTo.getId(), replyTo.getSender().getId(),
                replyTo.getBody() == null ? null : shorten(replyTo.getBody()), replyTo.getImages().size(),
                replyTo.getTrip() != null, replyTo.isDeleted());
        List<ReactionDto> reactions = message.getReactions().stream()
                .map(r -> new ReactionDto(r.getUser().getId(), r.getReaction())).toList();
        return new MessageDto(message.getId(), message.getConversation().getId(), message.getSender().getId(),
                message.getBody(), imageUrls, preview, unavailable, reply, reactions, message.isDeleted(), message.getCreatedAt());
    }

    private static String shorten(String text) {
        return text.length() <= REPLY_PREVIEW ? text : text.substring(0, REPLY_PREVIEW).strip() + "…";
    }

    // ---------------------------------------------------------------- pomocné

    private Map<Long, Long> unreadByConversation(User me) {
        return messageRepository.countUnreadByConversation(me.getId()).stream()
                .collect(Collectors.toMap(row -> (Long) row[0], row -> (Long) row[1]));
    }

    // změněnou zprávu dostane každý účastník ze svého pohledu (náhled sdílené cesty podle jeho oprávnění)
    private void notifyUpdated(Message message) {
        memberRepository.findByConversationIds(List.of(message.getConversation().getId()))
                .forEach(m -> notifier.send(m.getUser().getEmail(), ChatEvent.updated(toMessage(m.getUser(), message))));
    }

    // psát (a reagovat) jde jen v přijaté konverzaci, kde je ještě někdo další a nikdo nikoho nezablokoval; vrací všechny účastníky
    private List<ConversationMember> requireCanWrite(ConversationMember mine, User me) {
        if (!mine.isActive()) throw new ForbiddenException("Accept the message request first");
        List<ConversationMember> all = memberRepository.findByConversationIds(List.of(mine.getConversation().getId()));
        List<ConversationMember> others = all.stream().filter(m -> !m.getUser().getId().equals(me.getId())).toList();
        if (others.isEmpty()) throw new ForbiddenException("Nobody else is in this conversation");
        if (!mine.getConversation().isGroup()) {
            User other = others.get(0).getUser();
            if (other.isBlocked() || people.isBlockedBetween(me, other)) throw new ForbiddenException("Messaging is not possible");
        }
        return all;
    }

    private Message messageIn(Long conversationId, Long messageId) {
        return messageRepository.findById(messageId)
                .filter(m -> m.getConversation().getId().equals(conversationId))
                .orElseThrow(() -> new NotFoundException("Message not found"));
    }

    private void notifyMembers(Long conversationId, ChatEvent event) {
        memberRepository.findByConversationIds(List.of(conversationId))
                .forEach(m -> notifier.send(m.getUser().getEmail(), event));
    }

    private void deleteConversation(Long conversationId) {
        messageRepository.deleteByConversationId(conversationId);
        memberRepository.deleteByConversationId(conversationId);
        conversationRepository.deleteDirectly(conversationId);
        storage.deleteAfterCommit(directory(conversationId));
    }

    private static String directory(Long conversationId) {
        return "messages/" + conversationId;
    }

    // cizí konverzace se tváří jako neexistující
    private ConversationMember membership(Long conversationId, User me) {
        return memberRepository.findMembership(conversationId, me.getId())
                .orElseThrow(() -> new NotFoundException("Conversation not found"));
    }

    private ConversationMember activeMembership(Long conversationId, User me) {
        ConversationMember membership = membership(conversationId, me);
        if (!membership.isActive()) throw new ForbiddenException("Accept the message request first");
        return membership;
    }

    private static Conversation requireGroup(Conversation conversation) {
        if (!conversation.isGroup()) throw new IllegalArgumentException("Not a group conversation");
        return conversation;
    }

    private static String groupName(String name) {
        String clean = name == null ? "" : name.strip();
        if (clean.isEmpty() || clean.length() > MAX_NAME) throw new IllegalArgumentException("Invalid group name");
        return clean;
    }

    private static Set<Long> cleanIds(List<Long> ids, User me) {
        Set<Long> clean = new LinkedHashSet<>(ids == null ? List.of() : ids);
        clean.remove(null);
        clean.remove(me.getId());
        return clean;
    }

    // do skupiny lze přidat jen svoje přátele (vzájemné sledování), ne zablokované účty
    private List<User> friendsAmong(User me, Set<Long> ids) {
        Map<Long, User> friends = followRepository.findFriendsOf(me.getId()).stream()
                .filter(u -> !u.isBlocked())
                .collect(Collectors.toMap(User::getId, Function.identity(), (a, b) -> a));
        if (!friends.keySet().containsAll(ids)) throw new IllegalArgumentException("Only friends can be added to a group");
        return ids.stream().map(friends::get).toList();
    }

    private boolean friends(User a, User b) {
        return approved(a, b) && approved(b, a);
    }

    private boolean approved(User follower, User followed) {
        return followRepository.findByFollowerIdAndFollowedId(follower.getId(), followed.getId())
                .map(Follow::isApproved).orElse(false);
    }

    private User findUser(String email) {
        return userRepository.findByEmail(email).orElseThrow(() -> new NotFoundException("User not found"));
    }

    private User findTraveler(Long userId) {
        return userRepository.findById(userId).filter(u -> !u.isBlocked())
                .orElseThrow(() -> new NotFoundException("User not found"));
    }
}
