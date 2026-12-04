package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.ConversationMember;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Collection;
import java.util.List;
import java.util.Optional;

public interface ConversationMemberRepository extends JpaRepository<ConversationMember, Long> {

    @Query("SELECT m FROM ConversationMember m JOIN FETCH m.conversation WHERE m.conversation.id = :conversationId AND m.user.id = :userId")
    Optional<ConversationMember> findMembership(@Param("conversationId") Long conversationId, @Param("userId") Long userId);

    // moje konverzace, nejnovější nahoře
    @Query("SELECT m FROM ConversationMember m JOIN FETCH m.conversation c WHERE m.user.id = :userId"
            + " ORDER BY COALESCE(c.lastMessageAt, c.createdAt) DESC")
    List<ConversationMember> findByUser(@Param("userId") Long userId);

    // účastníci více konverzací najednou (seznam konverzací bez dotazu na každou zvlášť)
    @Query("SELECT m FROM ConversationMember m JOIN FETCH m.user WHERE m.conversation.id IN :ids ORDER BY m.joinedAt")
    List<ConversationMember> findByConversationIds(@Param("ids") Collection<Long> ids);

    long countByConversationId(Long conversationId);

    // přijaté žádosti o zprávu, ve kterých už nějaká zpráva je (odznak v menu)
    @Query("SELECT COUNT(m) FROM ConversationMember m WHERE m.user.id = :userId"
            + " AND m.status = cz.upa.travellogbackend.model.ConversationMember.Status.REQUEST"
            + " AND m.conversation.lastMessageAt IS NOT NULL")
    long countRequests(@Param("userId") Long userId);

    @Modifying
    @Query("DELETE FROM ConversationMember m WHERE m.conversation.id = :conversationId")
    void deleteByConversationId(@Param("conversationId") Long conversationId);
}
