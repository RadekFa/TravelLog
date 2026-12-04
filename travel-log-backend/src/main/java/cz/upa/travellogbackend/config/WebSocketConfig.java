package cz.upa.travellogbackend.config;

import cz.upa.travellogbackend.repository.UserRepository;
import cz.upa.travellogbackend.security.JwtUtils;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.context.annotation.Configuration;
import org.springframework.messaging.Message;
import org.springframework.messaging.MessageChannel;
import org.springframework.messaging.MessageDeliveryException;
import org.springframework.messaging.simp.config.ChannelRegistration;
import org.springframework.messaging.simp.config.MessageBrokerRegistry;
import org.springframework.messaging.simp.stomp.StompCommand;
import org.springframework.messaging.simp.stomp.StompHeaderAccessor;
import org.springframework.messaging.support.ChannelInterceptor;
import org.springframework.messaging.support.MessageHeaderAccessor;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.web.socket.config.annotation.EnableWebSocketMessageBroker;
import org.springframework.web.socket.config.annotation.StompEndpointRegistry;
import org.springframework.web.socket.config.annotation.WebSocketMessageBrokerConfigurer;

import java.util.List;

/*
zprávy v reálném čase: WebSocket na /ws s protokolem STOMP
- prohlížeč při otevření WebSocketu neumí poslat hlavičku Authorization, proto se JWT posílá až v rámci CONNECT
  a ověřuje se tady (stejně jako ve filtru pro REST: platný token a nezablokovaný účet)
- klient smí odebírat jen vlastní frontu /user/queue/… (události mu posílá server, ne ostatní uživatelé)
- zprávy se ukládají přes REST; přes WebSocket chodí jen upozornění a „píše…“ (/app/typing)
*/
@Configuration
@EnableWebSocketMessageBroker
public class WebSocketConfig implements WebSocketMessageBrokerConfigurer {

    private final JwtUtils jwtUtils;
    private final UserRepository userRepository;
    private final List<String> allowedOrigins;

    public WebSocketConfig(JwtUtils jwtUtils, UserRepository userRepository,
                           @Value("${app.cors.allowed-origins}") List<String> allowedOrigins) {
        this.jwtUtils = jwtUtils;
        this.userRepository = userRepository;
        this.allowedOrigins = allowedOrigins;
    }

    @Override
    public void registerStompEndpoints(StompEndpointRegistry registry) {
        registry.addEndpoint("/ws").setAllowedOrigins(allowedOrigins.toArray(String[]::new));
    }

    @Override
    public void configureMessageBroker(MessageBrokerRegistry registry) {
        registry.enableSimpleBroker("/queue");
        registry.setApplicationDestinationPrefixes("/app");
        registry.setUserDestinationPrefix("/user");
    }

    @Override
    public void configureClientInboundChannel(ChannelRegistration registration) {
        registration.interceptors(new ChannelInterceptor() {
            @Override
            public Message<?> preSend(Message<?> message, MessageChannel channel) {
                StompHeaderAccessor accessor = MessageHeaderAccessor.getAccessor(message, StompHeaderAccessor.class);
                if (accessor == null || accessor.getCommand() == null) return message;
                StompCommand command = accessor.getCommand();
                if (command == StompCommand.CONNECT) {
                    accessor.setUser(authenticate(accessor.getFirstNativeHeader("Authorization")));
                } else if (command == StompCommand.SUBSCRIBE) {
                    String destination = accessor.getDestination();
                    if (accessor.getUser() == null || destination == null || !destination.startsWith("/user/queue/")) {
                        throw new MessageDeliveryException("Subscription not allowed");
                    }
                } else if (command == StompCommand.SEND && accessor.getUser() == null) {
                    throw new MessageDeliveryException("Not authenticated");
                }
                return message;
            }
        });
    }

    private UsernamePasswordAuthenticationToken authenticate(String header) {
        if (header == null || !header.startsWith("Bearer ")) throw new MessageDeliveryException("Missing token");
        String token = header.substring(7);
        if (!jwtUtils.validateToken(token)) throw new MessageDeliveryException("Invalid token");
        String email = jwtUtils.getEmailFromToken(token);
        if (userRepository.existsByEmailAndBlockedAtIsNotNull(email)) throw new MessageDeliveryException("Account blocked");
        return new UsernamePasswordAuthenticationToken(email, null,
                List.of(new SimpleGrantedAuthority(jwtUtils.getRoleFromToken(token))));
    }
}
