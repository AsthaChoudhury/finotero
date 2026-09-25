package com.finotero.domain.repository;

import com.finotero.domain.entity.Company;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CompanyRepository extends JpaRepository<Company, UUID> {

    @Query("SELECT c FROM Company c WHERE c.organization.id = :orgId AND c.deletedAt IS NULL")
    List<Company> findAllByOrganizationId(@Param("orgId") UUID orgId);

    @Query("SELECT c FROM Company c WHERE c.id = :id AND c.organization.id = :orgId AND c.deletedAt IS NULL")
    Optional<Company> findByIdAndOrganizationId(@Param("id") UUID id, @Param("orgId") UUID orgId);
}
