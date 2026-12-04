package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.Conversation;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;

public interface ConversationRepository extends JpaRepository<Conversation, Long> {

    Optional<Conversation> findByDirectKey(String directKey);

    // smazání bez načtení do paměti (účastníci a zprávy se mažou předem stejným způsobem)
    @Modifying
    @Query("DELETE FROM Conversation c WHERE c.id = :id")
    void deleteDirectly(@Param("id") Long id);
}
