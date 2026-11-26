package cz.upa.travellogbackend.repository;

import cz.upa.travellogbackend.model.AdminAction;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

/*
repozitář záznamu akcí administrátorů (od nejnovějších)
*/
public interface AdminActionRepository extends JpaRepository<AdminAction, Long> {
    Page<AdminAction> findAllByOrderByCreatedAtDesc(Pageable pageable);
}
