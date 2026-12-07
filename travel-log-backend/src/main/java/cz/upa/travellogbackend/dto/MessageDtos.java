package cz.upa.travellogbackend.dto;

import cz.upa.travellogbackend.model.Conversation;
import cz.upa.travellogbackend.model.ConversationMember;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.List;

/*
soukromé zprávy z pohledu přihlášeného uživatele
*/
public final class MessageDtos {

    private MessageDtos() {}

    // sdílená cesta ve zprávě; když ji příjemce kvůli soukromí nesmí vidět, posílá se null a unavailable
    public record TripPreview(Long id, String countryCode, LocalDate arrivalDate, LocalDate departureDate,
                              String coverUrl, PersonDto owner) {}

    // citovaná zpráva u odpovědi: zkrácený text a co dalšího obsahovala (obrázky, cesta), případně že byla smazána
    public record ReplyPreview(Long id, Long senderId, String body, int imageCount, boolean trip, boolean deleted) {}

    // reakce účastníka (kód HEART, LAUGH…)
    public record ReactionDto(Long userId, String reaction) {}

    // smazaná zpráva nemá obsah ani reakce, jen deleted = true
    public record MessageDto(Long id, Long conversationId, Long senderId, String body, List<String> imageUrls,
                             TripPreview trip, boolean tripUnavailable, ReplyPreview replyTo, List<ReactionDto> reactions,
                             boolean deleted, LocalDateTime createdAt) {}

    // účastník a kam až konverzaci přečetl (pro „Přečteno“ u odeslané zprávy)
    public record MemberDto(PersonDto person, ConversationMember.Status status, Long lastReadId) {}

    /*
    konverzace v seznamu i v hlavičce otevřené konverzace
    status = můj stav (REQUEST = žádost o zprávu, kterou mám přijmout nebo odmítnout)
    pending = osobní konverzace, ve které druhý ještě nepřijal moji žádost
    canSend = mohu psát (nejsem v žádosti, nikdo z nás nikoho nezablokoval, skupina má ještě někoho dalšího)
    members = ostatní účastníci (bez mě)
    */
    public record ConversationDto(Long id, Conversation.Type type, String name, Long createdById,
                                  ConversationMember.Status status, boolean pending, boolean canSend,
                                  List<MemberDto> members, MessageDto lastMessage, long unread, Long myLastReadId) {}

    public record MessagesPage(List<MessageDto> items, boolean hasMore) {}

    public record UnreadCounts(long messages, long requests) {}

    public record GroupRequest(String name, List<Long> memberIds) {}

    public record MembersRequest(List<Long> memberIds) {}

    public record RenameRequest(String name) {}

    public record ReadRequest(Long messageId) {}

    public record ReactionRequest(String reaction) {}

    /*
    událost poslaná přes WebSocket jednomu uživateli
    MESSAGE = nová zpráva, UPDATED = změněná zpráva (reakce, smazání), READ = někdo dočetl, TYPING = někdo píše,
    CONVERSATION = změna konverzace (přijatá žádost, nový účastník, přejmenování), REMOVED = konverzace pro mě skončila
    */
    public record ChatEvent(String type, Long conversationId, MessageDto message, Long userId, Long lastReadId) {
        public static ChatEvent message(MessageDto message) {
            return new ChatEvent("MESSAGE", message.conversationId(), message, message.senderId(), null);
        }
        public static ChatEvent updated(MessageDto message) {
            return new ChatEvent("UPDATED", message.conversationId(), message, null, null);
        }
        public static ChatEvent read(Long conversationId, Long userId, Long lastReadId) {
            return new ChatEvent("READ", conversationId, null, userId, lastReadId);
        }
        public static ChatEvent typing(Long conversationId, Long userId) {
            return new ChatEvent("TYPING", conversationId, null, userId, null);
        }
        public static ChatEvent conversation(Long conversationId) {
            return new ChatEvent("CONVERSATION", conversationId, null, null, null);
        }
        public static ChatEvent removed(Long conversationId) {
            return new ChatEvent("REMOVED", conversationId, null, null, null);
        }
    }
}
