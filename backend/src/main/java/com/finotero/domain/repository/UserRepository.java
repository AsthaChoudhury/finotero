package com.finotero.domain.repository;

import com.finotero.domain.entity.User;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

@Repository
public interface UserRepository extends JpaRepository<User, UUID> {

    @Query("SELECT u FROM User u WHERE u.email = :email AND u.deletedAt IS NULL")
    Optional<User> findByEmail(@Param("email") String email);

    @Query("SELECT u FROM User u WHERE u.id = :id AND u.organization.id = :orgId AND u.deletedAt IS NULL")
    Optional<User> findByIdAndOrganizationId(@Param("id") UUID id, @Param("orgId") UUID orgId);

    @Query("SELECT u FROM User u WHERE u.organization.id = :orgId AND u.deletedAt IS NULL")
    List<User> findAllByOrganizationId(@Param("orgId") UUID orgId);

    boolean existsByEmail(String email);

    Page<User> findAll(Pageable pageable);
}