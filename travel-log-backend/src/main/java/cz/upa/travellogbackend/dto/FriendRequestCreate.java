package cz.upa.travellogbackend.dto;

import jakarta.validation.constraints.NotNull;

/**
 požadavek na odeslání žádosti o přátelství uživateli s daným id
 */
public record FriendRequestCreate(@NotNull Long userId) {}
