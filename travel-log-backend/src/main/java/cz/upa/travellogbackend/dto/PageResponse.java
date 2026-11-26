package cz.upa.travellogbackend.dto;

import org.springframework.data.domain.Page;

import java.util.List;
import java.util.function.Function;

/**
 jedna stránka výsledků pro API (stabilní tvar JSON nezávislý na interní třídě Page ze Spring Data)
 */
public record PageResponse<T>(List<T> items, int page, int totalPages, long totalElements) {

    public static <E, T> PageResponse<T> of(Page<E> page, Function<E, T> mapper) {
        return new PageResponse<>(page.getContent().stream().map(mapper).toList(),
                page.getNumber(), page.getTotalPages(), page.getTotalElements());
    }
}
