package com.finotero.domain.repository;

import com.finotero.domain.entity.CompanyStar;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;
import java.util.UUID;

public interface CompanyStarRepository extends JpaRepository<CompanyStar, CompanyStar.Key> {

    /** Every star the user has, including customers they can no longer see. */
    @Query("SELECT s.companyId FROM CompanyStar s WHERE s.userId = :userId AND s.organizationId = :orgId "
            + "ORDER BY s.position, s.companyId")
    List<UUID> findCompanyIds(@Param("userId") UUID userId, @Param("orgId") UUID orgId);

    /** Adds the star at the end. Does nothing if it is already there. */
    @Modifying
    @Query(value = "INSERT INTO company_stars (user_id, company_id, organization_id, position) "
            + "SELECT :userId, :companyId, :orgId, COALESCE(MAX(position) + 1, 0) FROM company_stars "
            + "WHERE user_id = :userId ON CONFLICT (user_id, company_id) DO NOTHING", nativeQuery = true)
    void add(@Param("userId") UUID userId, @Param("companyId") UUID companyId, @Param("orgId") UUID orgId);

    @Modifying
    @Query(value = "INSERT INTO company_stars (user_id, company_id, organization_id, position) "
            + "VALUES (:userId, :companyId, :orgId, :position) "
            + "ON CONFLICT (user_id, company_id) DO UPDATE SET position = EXCLUDED.position", nativeQuery = true)
    void place(@Param("userId") UUID userId, @Param("companyId") UUID companyId, @Param("orgId") UUID orgId,
            @Param("position") int position);

    @Modifying
    @Query("DELETE FROM CompanyStar s WHERE s.userId = :userId AND s.companyId = :companyId "
            + "AND s.organizationId = :orgId")
    void remove(@Param("userId") UUID userId, @Param("companyId") UUID companyId, @Param("orgId") UUID orgId);
}
