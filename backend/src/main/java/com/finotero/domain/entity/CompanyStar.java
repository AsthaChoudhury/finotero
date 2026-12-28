package com.finotero.domain.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.Id;
import jakarta.persistence.IdClass;
import jakarta.persistence.Table;

import java.io.Serializable;
import java.util.Objects;
import java.util.UUID;

/** Read side only; rows are written with upserts in CompanyStarRepository. */
@Entity
@Table(name = "company_stars")
@IdClass(CompanyStar.Key.class)
public class CompanyStar {

    @Id
    @Column(name = "user_id")
    private UUID userId;

    @Id
    @Column(name = "company_id")
    private UUID companyId;

    @Column(name = "organization_id", nullable = false)
    private UUID organizationId;

    @Column(nullable = false)
    private int position;

    public UUID getUserId() {
        return userId;
    }

    public UUID getCompanyId() {
        return companyId;
    }

    public UUID getOrganizationId() {
        return organizationId;
    }

    public int getPosition() {
        return position;
    }

    public static class Key implements Serializable {

        private UUID userId;
        private UUID companyId;

        public Key() {
        }

        public Key(UUID userId, UUID companyId) {
            this.userId = userId;
            this.companyId = companyId;
        }

        @Override
        public boolean equals(Object o) {
            return o instanceof Key k && Objects.equals(userId, k.userId) && Objects.equals(companyId, k.companyId);
        }

        @Override
        public int hashCode() {
            return Objects.hash(userId, companyId);
        }
    }
}
