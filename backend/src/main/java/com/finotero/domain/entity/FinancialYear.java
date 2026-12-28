package com.finotero.domain.entity;

import com.finotero.domain.enums.FinancialBasis;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.Map;
import java.util.UUID;

/** One financial year of a customer's figures. Amounts are in crore. */
@Entity
@Table(name = "financial_years")
public class FinancialYear {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "company_id", nullable = false, updatable = false)
    private UUID companyId;

    /** The year it ends in. */
    @Column(nullable = false)
    private int year;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "TEXT")
    private FinancialBasis basis;

    @Column(columnDefinition = "TEXT")
    private String source;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, BigDecimal> figures;

    @Column(name = "created_by", nullable = false, updatable = false)
    private UUID createdBy;

    @Column(name = "updated_by", nullable = false)
    private UUID updatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @Column(name = "deleted_at")
    private OffsetDateTime deletedAt;

    protected FinancialYear() {
    }

    public FinancialYear(UUID organizationId, UUID companyId, UUID createdBy) {
        this.organizationId = organizationId;
        this.companyId = companyId;
        this.createdBy = createdBy;
    }

    public void change(int year, FinancialBasis basis, String source, Map<String, BigDecimal> figures, UUID userId) {
        this.year = year;
        this.basis = basis;
        this.source = source;
        this.figures = figures;
        touch(userId);
    }

    public void delete(UUID userId) {
        this.deletedAt = OffsetDateTime.now();
        touch(userId);
    }

    private void touch(UUID userId) {
        this.updatedBy = userId;
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() {
        return id;
    }

    public int getYear() {
        return year;
    }

    public FinancialBasis getBasis() {
        return basis;
    }

    public String getSource() {
        return source;
    }

    public Map<String, BigDecimal> getFigures() {
        return figures;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
