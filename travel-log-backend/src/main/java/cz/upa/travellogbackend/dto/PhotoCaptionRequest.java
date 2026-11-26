package cz.upa.travellogbackend.dto;

import jakarta.validation.constraints.Size;

/**
 požadavek na změnu popisku fotografie (prázdný popisek ho odstraní)
 */
public record PhotoCaptionRequest(
        @Size(max = 255, message = "Caption must be at most 255 characters") String caption
) {}
