package com.finotero.domain.repository;

import com.finotero.domain.entity.LenderPlan;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LenderPlanRepository extends JpaRepository<LenderPlan, UUID> {

    /** Plans of deleted lenders are left out. */
    @Query("SELECT p FROM LenderPlan p JOIN FETCH p.lender l WHERE p.organization.id = :orgId "
            + "AND p.deletedAt IS NULL AND l.deletedAt IS NULL ORDER BY p.createdAt")
    List<LenderPlan> findAllActive(@Param("orgId") UUID orgId);

    @Query("SELECT p FROM LenderPlan p JOIN FETCH p.lender l WHERE p.id = :id AND p.organization.id = :orgId "
            + "AND p.deletedAt IS NULL AND l.deletedAt IS NULL")
    Optional<LenderPlan> findActive(@Param("id") UUID id, @Param("orgId") UUID orgId);

    @Query("SELECT p FROM LenderPlan p WHERE p.organization.id = :orgId AND p.lender.id = :lenderId "
            + "AND p.kind = :kind AND p.deletedAt IS NULL AND p.doneOn IS NULL")
    Optional<LenderPlan> findOpen(@Param("orgId") UUID orgId, @Param("lenderId") UUID lenderId,
            @Param("kind") String kind);
}
