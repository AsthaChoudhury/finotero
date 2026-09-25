package com.finotero.domain.repository;

import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.finotero.domain.entity.Product;

@Repository
public interface ProductRepository extends JpaRepository<Product, UUID> {

    @Query("SELECT u FROM Product u WHERE u.id = :id AND u.organization.id = :orgId AND u.deletedAt IS NULL")
    Optional<Product> findByIdAndOrganizationId(@Param("id") UUID id, @Param("orgId") UUID orgId);

}
