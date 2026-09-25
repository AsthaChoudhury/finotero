package com.finotero.domain.repository;

import com.finotero.domain.entity.Deal;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface DealRepository extends JpaRepository<Deal, UUID> {

    @Query("SELECT d FROM Deal d WHERE d.organization.id = :orgId AND d.deletedAt IS NULL")
    List<Deal> findAllByOrganizationId(@Param("orgId") UUID orgId);

    @Query("SELECT d FROM Deal d WHERE d.organization.id = :orgId AND d.assignedTo.id = :userId AND d.deletedAt IS NULL")
    List<Deal> findAllByOrganizationIdAndAssignedToId(@Param("orgId") UUID orgId, @Param("userId") UUID userId);

    @Query("SELECT d FROM Deal d WHERE d.id = :id AND d.organization.id = :orgId AND d.deletedAt IS NULL")
    Optional<Deal> findByIdAndOrganizationId(@Param("id") UUID id, @Param("orgId") UUID orgId);

    @Query("SELECT d FROM Deal d WHERE d.company.id = :companyId AND d.organization.id = :orgId AND d.deletedAt IS NULL")
    List<Deal> findAllByCompanyIdAndOrganizationId(@Param("companyId") UUID companyId, @Param("orgId") UUID orgId);
}
