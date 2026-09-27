package com.finotero.domain.repository;

import java.util.List;
import java.util.Optional;
import java.util.UUID;

import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import com.finotero.domain.entity.UserSession;

@Repository
public interface UserSessionRepository extends JpaRepository<UserSession, UUID> {

    @Query("SELECT s FROM UserSession s WHERE s.refreshTokenHash = :hash AND s.revokedAt IS NULL")
    Optional<UserSession> findByRefreshTokenHashAndRevokedAtIsNull(@Param("hash") String hash);

    @Query("SELECT s FROM UserSession s WHERE s.user.id = :userId AND s.revokedAt IS NULL")
    List<UserSession> findAllByUserIdAndRevokedAtIsNull(@Param("userId") UUID userId);
}
