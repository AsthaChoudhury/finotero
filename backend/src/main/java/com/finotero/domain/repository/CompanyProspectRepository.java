package com.finotero.domain.repository;

import com.finotero.domain.entity.CompanyProspect;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface CompanyProspectRepository extends JpaRepository<CompanyProspect, UUID> {

    /** Oldest first. */
    @Query("SELECT p FROM CompanyProspect p WHERE p.companyId = :companyId AND p.organizationId = :orgId "
            + "AND p.deletedAt IS NULL ORDER BY p.createdAt, p.id")
    List<CompanyProspect> findActive(@Param("companyId") UUID companyId, @Param("orgId") UUID orgId);

    /** Lenders that have a file on any of the customer's deals, whatever its stage. */
    @Query("SELECT DISTINCT a.lender.name FROM Application a WHERE a.deal.company.id = :companyId "
            + "AND a.organizationId = :orgId AND a.deletedAt IS NULL AND a.deal.deletedAt IS NULL")
    List<String> findLenderNamesWithFile(@Param("companyId") UUID companyId, @Param("orgId") UUID orgId);
}
