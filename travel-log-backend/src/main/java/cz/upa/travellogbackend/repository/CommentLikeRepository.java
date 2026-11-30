package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.CommentLike;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

/*
repozitář lajků komentářů
*/
public interface CommentLikeRepository extends JpaRepository<CommentLike, Long> {

    Optional<CommentLike> findByCommentIdAndUserId(Long commentId, Long userId);

    // lajky komentářů vybraných komentářů (s uživateli kvůli skrytí zablokovaných)
    @Query("SELECT l FROM CommentLike l JOIN FETCH l.user WHERE l.comment.id IN :commentIds")
    List<CommentLike> findByCommentIds(@Param("commentIds") Collection<Long> commentIds);
}
