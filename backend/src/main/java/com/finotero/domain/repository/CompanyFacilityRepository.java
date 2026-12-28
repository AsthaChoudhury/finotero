package com.finotero.domain.repository;

import com.finotero.domain.entity.CompanyFacility;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface CompanyFacilityRepository extends JpaRepository<CompanyFacility, UUID> {

    /** Oldest first. */
    @Query("SELECT f FROM CompanyFacility f WHERE f.companyId = :companyId AND f.organizationId = :orgId "
            + "AND f.deletedAt IS NULL ORDER BY f.createdAt, f.id")
    List<CompanyFacility> findActive(@Param("companyId") UUID companyId, @Param("orgId") UUID orgId);
}
