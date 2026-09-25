package com.finotero.domain.repository;

import com.finotero.domain.entity.Customer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface CustomerRepository extends JpaRepository<Customer, UUID> {

    @Query("SELECT c FROM Customer c WHERE c.organization.id = :orgId AND c.deletedAt IS NULL")
    List<Customer> findAllByOrganizationId(@Param("orgId") UUID orgId);

    @Query("SELECT c FROM Customer c WHERE c.id = :id AND c.organization.id = :orgId AND c.deletedAt IS NULL")
    Optional<Customer> findByIdAndOrganizationId(@Param("id") UUID id, @Param("orgId") UUID orgId);

    @Query("SELECT c FROM Customer c WHERE c.email = :email AND c.organization.id = :orgId AND c.deletedAt IS NULL")
    Optional<Customer> findByEmailAndOrganizationId(@Param("email") String email, @Param("orgId") UUID orgId);
}