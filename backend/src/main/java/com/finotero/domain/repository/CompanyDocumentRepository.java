package com.finotero.domain.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.finotero.domain.entity.CompanyDocument;

// CompanyDocument has no organization_id of its own; the service verifies
// the parent Company belongs to the org before ever touching this
// repository, so queries here only need to scope by companyId.
@Repository
public interface CompanyDocumentRepository extends JpaRepository<CompanyDocument, UUID> {

    List<CompanyDocument> findAllByCompanyId(UUID companyId);

    @Query("SELECT d FROM CompanyDocument d WHERE d.company.id = :companyId AND d.checklistItem.id = :checklistItemId")
    Optional<CompanyDocument> findByCompanyIdAndChecklistItemId(@Param("companyId") UUID companyId,
            @Param("checklistItemId") UUID checklistItemId);
}
