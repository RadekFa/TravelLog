package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.Message;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;

public interface MessageRepository extends JpaRepository<Message, Long> {

    // nejnovější zprávy konverzace (od nejnovější); before = id, od kterého se dočítají starší
    @Query("SELECT m FROM Message m JOIN FETCH m.sender LEFT JOIN FETCH m.trip WHERE m.conversation.id = :conversationId"
            + " AND (:before IS NULL OR m.id < :before) ORDER BY m.id DESC")
    List<Message> findPage(@Param("conversationId") Long conversationId, @Param("before") Long before, Pageable page);

    // poslední zpráva každé z konverzací (náhled v seznamu)
    @Query("SELECT m FROM Message m JOIN FETCH m.sender WHERE m.id IN"
            + " (SELECT MAX(m2.id) FROM Message m2 WHERE m2.conversation.id IN :ids GROUP BY m2.conversation.id)")
    List<Message> findLastOf(@Param("ids") Collection<Long> ids);

    // počty nepřečtených zpráv od ostatních po konverzacích: [id konverzace, počet]
    @Query("SELECT m.conversation.id, COUNT(m) FROM Message m, ConversationMember cm"
            + " WHERE cm.user.id = :userId AND cm.conversation = m.conversation AND m.sender.id <> :userId"
            + " AND m.id > COALESCE(cm.lastReadId, 0) GROUP BY m.conversation.id")
    List<Object[]> countUnreadByConversation(@Param("userId") Long userId);

    // obrázky konverzace (smazání souborů spolu s konverzací)
    @Query("SELECT m.imagePath FROM Message m WHERE m.conversation.id = :conversationId AND m.imagePath IS NOT NULL")
    List<String> findImagePaths(@Param("conversationId") Long conversationId);

    @Modifying
    @Query("DELETE FROM Message m WHERE m.conversation.id = :conversationId")
    void deleteByConversationId(@Param("conversationId") Long conversationId);
}
