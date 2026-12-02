package cz.upa.travellogbackend.dto;

/**
 označený uživatel (@jméno) v komentáři: id pro odkaz na profil a jméno, jak je v textu
 */
public record MentionDto(Long id, String username) {}
