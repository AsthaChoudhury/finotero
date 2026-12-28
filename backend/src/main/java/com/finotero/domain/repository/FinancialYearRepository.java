package com.finotero.domain.repository;

import com.finotero.domain.entity.FinancialYear;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface FinancialYearRepository extends JpaRepository<FinancialYear, UUID> {

    /** Oldest first. */
    @Query("SELECT f FROM FinancialYear f WHERE f.companyId = :companyId AND f.organizationId = :orgId "
            + "AND f.deletedAt IS NULL ORDER BY f.year")
    List<FinancialYear> findActive(@Param("companyId") UUID companyId, @Param("orgId") UUID orgId);
}
