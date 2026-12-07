package cz.upa.travellogbackend.controller;

import cz.upa.travellogbackend.dto.MessageDtos.*;
import cz.upa.travellogbackend.service.MessageService;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.messaging.handler.annotation.MessageMapping;
import org.springframework.messaging.handler.annotation.Payload;
import org.springframework.security.core.Authentication;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.security.Principal;
import java.util.List;
import java.util.Map;

/*
soukromé zprávy: seznam konverzací, otevření konverzace s cestovatelem, skupiny přátel,
žádosti o zprávu (přijmout / odmítnout), zprávy s textem, obrázkem nebo sdílenou cestou a jejich přečtení
nové zprávy, přečtení a „píše…“ chodí příjemcům v reálném čase přes WebSocket (ChatNotifier)
*/
@RestController
@RequestMapping("/api/conversations")
public class MessageController {

    private final MessageService messageService;

    public MessageController(MessageService messageService) {
        this.messageService = messageService;
    }

    @GetMapping
    public List<ConversationDto> list(Authentication auth) {
        return messageService.list(auth.getName());
    }

    // počty pro odznak v menu
    @GetMapping("/unread")
    public UnreadCounts unread(Authentication auth) {
        return messageService.unread(auth.getName());
    }

    @GetMapping("/{id}")
    public ConversationDto get(@PathVariable Long id, Authentication auth) {
        return messageService.get(auth.getName(), id);
    }

    // osobní konverzace s cestovatelem (existující, nebo nová)
    @PostMapping("/direct/{userId}")
    public ConversationDto openDirect(@PathVariable Long userId, Authentication auth) {
        return messageService.openDirect(auth.getName(), userId);
    }

    @PostMapping("/groups")
    @ResponseStatus(HttpStatus.CREATED)
    public ConversationDto createGroup(@RequestBody GroupRequest request, Authentication auth) {
        return messageService.createGroup(auth.getName(), request);
    }

    @PostMapping("/{id}/members")
    public ConversationDto addMembers(@PathVariable Long id, @RequestBody MembersRequest request, Authentication auth) {
        return messageService.addMembers(auth.getName(), id, request);
    }

    @PutMapping("/{id}/name")
    public ConversationDto rename(@PathVariable Long id, @RequestBody RenameRequest request, Authentication auth) {
        return messageService.rename(auth.getName(), id, request);
    }

    @DeleteMapping("/{id}/members/me")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void leave(@PathVariable Long id, Authentication auth) {
        messageService.leave(auth.getName(), id);
    }

    @PostMapping("/{id}/accept")
    public ConversationDto accept(@PathVariable Long id, Authentication auth) {
        return messageService.accept(auth.getName(), id);
    }

    @PostMapping("/{id}/decline")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void decline(@PathVariable Long id, Authentication auth) {
        messageService.decline(auth.getName(), id);
    }

    @GetMapping("/{id}/messages")
    public MessagesPage messages(@PathVariable Long id, @RequestParam(required = false) Long before, Authentication auth) {
        return messageService.messages(auth.getName(), id, before);
    }

    // zpráva jako formulář: text, nepovinné obrázky, nepovinná sdílená cesta a zpráva, na kterou odpovídá
    @PostMapping(value = "/{id}/messages", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @ResponseStatus(HttpStatus.CREATED)
    public MessageDto send(@PathVariable Long id,
                           @RequestParam(required = false) String body,
                           @RequestParam(value = "images", required = false) List<MultipartFile> images,
                           @RequestParam(required = false) Long tripId,
                           @RequestParam(required = false) Long replyToId,
                           Authentication auth) {
        return messageService.send(auth.getName(), id, body, images, tripId, replyToId);
    }

    // smazání vlastní zprávy
    @DeleteMapping("/{id}/messages/{messageId}")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void delete(@PathVariable Long id, @PathVariable Long messageId, Authentication auth) {
        messageService.delete(auth.getName(), id, messageId);
    }

    // moje reakce na zprávu: nastavit / změnit a zrušit
    @PutMapping("/{id}/messages/{messageId}/reaction")
    public MessageDto react(@PathVariable Long id, @PathVariable Long messageId, @RequestBody ReactionRequest request,
                            Authentication auth) {
        return messageService.react(auth.getName(), id, messageId, request.reaction());
    }

    @DeleteMapping("/{id}/messages/{messageId}/reaction")
    public MessageDto unreact(@PathVariable Long id, @PathVariable Long messageId, Authentication auth) {
        return messageService.unreact(auth.getName(), id, messageId);
    }

    @PostMapping("/{id}/read")
    @ResponseStatus(HttpStatus.NO_CONTENT)
    public void markRead(@PathVariable Long id, @RequestBody ReadRequest request, Authentication auth) {
        messageService.markRead(auth.getName(), id, request.messageId());
    }

    // „píše…“ přes WebSocket: klient pošle na /app/typing { conversationId }
    @MessageMapping("/typing")
    public void typing(@Payload Map<String, Long> payload, Principal principal) {
        Long conversationId = payload.get("conversationId");
        if (principal != null && conversationId != null) {
            messageService.typing(principal.getName(), conversationId);
        }
    }
}
