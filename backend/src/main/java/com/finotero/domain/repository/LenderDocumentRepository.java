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

    // Org-wide, for the Lenders list. Fetch-joins what the mapper reads so
    // it's one query, not one per row.
    @Query("SELECT d FROM LenderDocument d JOIN FETCH d.checklistItem JOIN FETCH d.lender l "
            + "WHERE l.organization.id = :orgId AND l.deletedAt IS NULL")
    List<LenderDocument> findAllByOrganizationId(@Param("orgId") UUID orgId);
}
