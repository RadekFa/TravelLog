package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.CommentMention;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

/*
repozitář označení v komentářích
*/
public interface CommentMentionRepository extends JpaRepository<CommentMention, Long> {

    // označení u více komentářů najednou (vlákno, náhled v Aktivitě)
    @Query("SELECT m FROM CommentMention m JOIN FETCH m.user WHERE m.comment.id IN :commentIds ORDER BY m.id")
    List<CommentMention> findByCommentIds(@Param("commentIds") Collection<Long> commentIds);

    // úprava komentáře označení nahradí
    @Modifying
    @Query("DELETE FROM CommentMention m WHERE m.comment.id = :commentId")
    void deleteByCommentId(@Param("commentId") Long commentId);

    // komentáře, ve kterých mě někdo označil (upozornění)
    @Query("SELECT m FROM CommentMention m JOIN FETCH m.comment c JOIN FETCH c.user JOIN FETCH c.visit v JOIN FETCH v.user"
            + " JOIN FETCH v.country WHERE m.user.id = :userId ORDER BY m.createdAt DESC")
    List<CommentMention> findMentionsOf(@Param("userId") Long userId, Pageable pageable);
}
