package com.finotero.domain.repository;

import com.finotero.domain.entity.LenderPolicy;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface LenderPolicyRepository extends JpaRepository<LenderPolicy, UUID> {

    @Query("SELECT p FROM LenderPolicy p WHERE p.organizationId = :orgId AND p.deletedAt IS NULL "
            + "ORDER BY p.lenderId, lower(p.name)")
    List<LenderPolicy> findActive(@Param("orgId") UUID orgId);

    /** Holds the row until the transaction ends, so changes to one policy take turns. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT p FROM LenderPolicy p WHERE p.id = :id AND p.organizationId = :orgId AND p.deletedAt IS NULL")
    Optional<LenderPolicy> lockActive(@Param("id") UUID id, @Param("orgId") UUID orgId);

    /** Copies the saved policy as it is now. Call it before changing the policy. */
    @Modifying
    @Query(value = "INSERT INTO lender_policy_history (policy_id, organization_id, version, before, changed_by) "
            + "SELECT id, organization_id, version, jsonb_build_object('name', name, 'kind', kind, "
            + "'productIds', product_ids, 'criteria', criteria, 'policyDate', policy_date, 'source', source, "
            + "'notes', notes, 'updatedBy', updated_by, 'updatedAt', updated_at), :userId "
            + "FROM lender_policies WHERE id = :id", nativeQuery = true)
    void keepHistory(@Param("id") UUID id, @Param("userId") UUID userId);
}
