package cz.upa.travellogbackend.scenario;

import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.DisplayName;
import org.junit.jupiter.api.Test;
import org.springframework.messaging.converter.JacksonJsonMessageConverter;
import org.springframework.messaging.simp.stomp.StompFrameHandler;
import org.springframework.messaging.simp.stomp.StompHeaders;
import org.springframework.messaging.simp.stomp.StompSession;
import org.springframework.messaging.simp.stomp.StompSessionHandlerAdapter;
import org.springframework.web.socket.WebSocketHttpHeaders;
import org.springframework.web.socket.client.standard.StandardWebSocketClient;
import org.springframework.web.socket.messaging.WebSocketStompClient;
import tools.jackson.databind.JsonNode;

import java.lang.reflect.Type;
import java.util.ArrayList;
import java.util.List;
import java.util.Map;
import java.util.concurrent.BlockingQueue;
import java.util.concurrent.LinkedBlockingQueue;
import java.util.concurrent.TimeUnit;

import static org.junit.jupiter.api.Assertions.*;

/*
MS-25: zprávy v reálném čase – skutečné WebSocket (STOMP) spojení proti běžící aplikaci
*/
class ChatWebSocketTest extends ScenarioTestBase {

    private final List<StompSession> sessions = new ArrayList<>();

    @AfterEach
    void disconnect() {
        sessions.forEach(StompSession::disconnect);
    }

    // připojení s tokenem v rámci STOMP CONNECT a odběr vlastní fronty událostí
    private BlockingQueue<JsonNode> connect(String token) throws Exception {
        WebSocketStompClient client = new WebSocketStompClient(new StandardWebSocketClient());
        client.setMessageConverter(new JacksonJsonMessageConverter());
        StompHeaders connect = new StompHeaders();
        if (token != null) connect.add("Authorization", "Bearer " + token);
        StompSession session = client.connectAsync("ws://localhost:" + port + "/ws", new WebSocketHttpHeaders(), connect,
                new StompSessionHandlerAdapter() {}).get(5, TimeUnit.SECONDS);
        sessions.add(session);
        BlockingQueue<JsonNode> events = new LinkedBlockingQueue<>();
        session.subscribe("/user/queue/chat", new StompFrameHandler() {
            @Override
            public Type getPayloadType(StompHeaders headers) {
                return JsonNode.class;
            }

            @Override
            public void handleFrame(StompHeaders headers, Object payload) {
                events.add((JsonNode) payload);
            }
        });
        // odběr se na serveru zaregistruje asynchronně
        Thread.sleep(300);
        return events;
    }

    @Test
    @DisplayName("MS-25 Nová zpráva, přečtení a „píše…“ dorazí příjemci okamžitě; bez tokenu se nepřipojí")
    void ms25_realtime() throws Exception {
        Traveler ali = register("ali");
        Traveler bea = register("bea");
        befriend(ali, bea);
        long conv = api.post("/api/conversations/direct/" + bea.id(), ali.token(), "{}").json().get("id").asLong();

        BlockingQueue<JsonNode> beaEvents = connect(bea.token());
        BlockingQueue<JsonNode> aliEvents = connect(ali.token());

        // zpráva uložená přes REST přijde bee přes WebSocket
        api.form("/api/conversations/" + conv + "/messages", ali.token(), Map.of("body", "Ahoj!"), null, null, null);
        JsonNode event = beaEvents.poll(5, TimeUnit.SECONDS);
        assertNotNull(event, "message event");
        assertEquals("MESSAGE", event.get("type").asString());
        assertEquals(conv, event.get("conversationId").asLong());
        assertEquals("Ahoj!", event.get("message").get("body").asString());
        long messageId = event.get("message").get("id").asLong();
        // odesílatel ji dostane taky (další otevřená zařízení)
        assertEquals("MESSAGE", aliEvents.poll(5, TimeUnit.SECONDS).get("type").asString());

        // bea si zprávu přečte – ali dostane potvrzení
        api.post("/api/conversations/" + conv + "/read", bea.token(), Map.of("messageId", messageId));
        JsonNode read = aliEvents.poll(5, TimeUnit.SECONDS);
        assertNotNull(read, "read event");
        assertEquals("READ", read.get("type").asString());
        assertEquals(bea.id(), read.get("userId").asLong());
        assertEquals(messageId, read.get("lastReadId").asLong());

        // „píše…“ posílá klient přímo přes WebSocket
        sessions.get(0).send("/app/typing", Map.of("conversationId", conv));
        JsonNode typing = null;
        for (JsonNode e = aliEvents.poll(5, TimeUnit.SECONDS); e != null; e = aliEvents.poll(2, TimeUnit.SECONDS)) {
            if ("TYPING".equals(e.get("type").asString())) { typing = e; break; }
        }
        assertNotNull(typing, "typing event");
        assertEquals(bea.id(), typing.get("userId").asLong());

        // bez platného tokenu spojení nevznikne
        assertThrows(Exception.class, () -> connect(null));
        assertThrows(Exception.class, () -> connect("neplatny.token.x"));
    }
}
