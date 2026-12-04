package cz.upa.travellogbackend.service;

import cz.upa.travellogbackend.dto.MessageDtos.ChatEvent;
import org.springframework.messaging.simp.SimpMessagingTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;

/*
posílá události konverzací (nová zpráva, přečtení, psaní…) přihlášeným uživatelům přes WebSocket
uživatel je určený e-mailem (jméno principála ze STOMP spojení), cíl na klientovi je /user/queue/chat
uvnitř transakce se odesílá až po potvrzení zápisu – příjemce nesmí dostat zprávu, která se nakonec neuložila
*/
@Component
public class ChatNotifier {

    public static final String DESTINATION = "/queue/chat";

    private final SimpMessagingTemplate template;

    public ChatNotifier(SimpMessagingTemplate template) {
        this.template = template;
    }

    public void send(String email, ChatEvent event) {
        Runnable action = () -> template.convertAndSendToUser(email, DESTINATION, event);
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    action.run();
                }
            });
        } else {
            action.run();
        }
    }
}
