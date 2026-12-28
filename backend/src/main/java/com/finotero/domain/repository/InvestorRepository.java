package com.finotero.domain.repository;

import com.finotero.domain.entity.Investor;
import jakarta.persistence.LockModeType;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Lock;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

public interface InvestorRepository extends JpaRepository<Investor, UUID> {

    @Query("SELECT i FROM Investor i WHERE i.organizationId = :orgId AND i.deletedAt IS NULL ORDER BY lower(i.name)")
    List<Investor> findActive(@Param("orgId") UUID orgId);

    /** Holds the row until the transaction ends, so changes to one investor take turns. */
    @Lock(LockModeType.PESSIMISTIC_WRITE)
    @Query("SELECT i FROM Investor i WHERE i.id = :id AND i.organizationId = :orgId AND i.deletedAt IS NULL")
    Optional<Investor> lockActive(@Param("id") UUID id, @Param("orgId") UUID orgId);
}
