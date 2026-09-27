package com.finotero.domain.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.finotero.domain.entity.LenderDocument;

// Same shape as CompanyDocumentRepository: no organization_id of its own,
// the service verifies the parent Lender belongs to the org first.
@Repository
public interface LenderDocumentRepository extends JpaRepository<LenderDocument, UUID> {

    List<LenderDocument> findAllByLenderId(UUID lenderId);

    @Query("SELECT d FROM LenderDocument d WHERE d.lender.id = :lenderId AND d.checklistItem.id = :checklistItemId")
    Optional<LenderDocument> findByLenderIdAndChecklistItemId(@Param("lenderId") UUID lenderId,
            @Param("checklistItemId") UUID checklistItemId);
}
