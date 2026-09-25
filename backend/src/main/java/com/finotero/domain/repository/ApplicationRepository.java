package com.finotero.domain.repository;

import com.finotero.domain.entity.Application;
import com.finotero.domain.enums.ApplicationStatus;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.Optional;
import java.util.UUID;

public interface ApplicationRepository extends JpaRepository<Application, UUID>, JpaSpecificationExecutor<Application> {

        Optional<Application> findByIdAndOrganizationIdAndDeletedAtIsNull(UUID id, UUID organizationId);

        Page<Application> findAllByOrganizationIdAndDeletedAtIsNull(UUID organizationId, Pageable pageable);

        Page<Application> findAllByOrganizationIdAndStatusAndDeletedAtIsNull(UUID organizationId,
                        ApplicationStatus status,
                        Pageable pageable);

        @Query("SELECT COUNT(a) > 0 FROM Application a WHERE a.customer.id = :customerId AND a.lender.id = :lenderId AND a.organizationId = :orgId AND a.deletedAt IS NULL AND a.status NOT IN ('REJECTED', 'CUSTREJ', 'DISBURSED')")
        boolean existsActiveApplication(@Param("customerId") UUID customerId, @Param("lenderId") UUID lenderId,
                        @Param("orgId") UUID organizationId);
}