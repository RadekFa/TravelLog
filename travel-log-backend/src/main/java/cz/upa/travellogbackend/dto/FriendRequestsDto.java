package cz.upa.travellogbackend.dto;

import java.time.LocalDateTime;
import java.util.List;

/**
 čekající žádosti o přátelství přihlášeného uživatele: přijaté (incoming) a odeslané (outgoing)
 */
public record FriendRequestsDto(List<Request> incoming, List<Request> outgoing) {

    public record Request(Long id, PersonDto user, LocalDateTime createdAt) {}
}
