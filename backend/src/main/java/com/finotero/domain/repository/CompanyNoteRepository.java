package com.finotero.domain.repository;

import com.finotero.domain.entity.CompanyNote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface CompanyNoteRepository extends JpaRepository<CompanyNote, UUID> {

    /** Pinned notes first, then the newest. */
    @Query("SELECT n FROM CompanyNote n JOIN FETCH n.createdBy WHERE n.companyId = :companyId "
            + "AND n.organizationId = :orgId AND n.deletedAt IS NULL "
            + "ORDER BY CASE WHEN n.pinnedAt IS NULL THEN 1 ELSE 0 END, n.createdAt DESC, n.id")
    List<CompanyNote> findActive(@Param("companyId") UUID companyId, @Param("orgId") UUID orgId);
}
