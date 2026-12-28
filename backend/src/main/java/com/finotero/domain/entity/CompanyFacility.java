package com.finotero.domain.entity;

import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

/** A loan the customer already has. Amounts are in crore. */
@Entity
@Table(name = "company_facilities")
public class CompanyFacility {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "company_id", nullable = false, updatable = false)
    private UUID companyId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String lender;

    @Column(name = "facility_type", columnDefinition = "TEXT")
    private String type;

    @Column(precision = 14, scale = 4)
    private BigDecimal sanctioned;

    @Column(precision = 14, scale = 4)
    private BigDecimal outstanding;

    @Column(precision = 14, scale = 4)
    private BigDecimal emi;

    @Column(precision = 5, scale = 2)
    private BigDecimal rate;

    @Column(name = "tenor_months")
    private Integer tenorMonths;

    @Column(name = "maturity_date")
    private LocalDate maturityDate;

    @Column(columnDefinition = "TEXT")
    private String security;

    @Column(name = "created_by", nullable = false, updatable = false)
    private UUID createdBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @Column(name = "deleted_at")
    private OffsetDateTime deletedAt;

    protected CompanyFacility() {
    }

    public CompanyFacility(UUID organizationId, UUID companyId, UUID createdBy) {
        this.organizationId = organizationId;
        this.companyId = companyId;
        this.createdBy = createdBy;
    }

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    public UUID getId() {
        return id;
    }

    public String getLender() {
        return lender;
    }

    public void setLender(String lender) {
        this.lender = lender;
    }

    public String getType() {
        return type;
    }

    public void setType(String type) {
        this.type = type;
    }

    public BigDecimal getSanctioned() {
        return sanctioned;
    }

    public void setSanctioned(BigDecimal sanctioned) {
        this.sanctioned = sanctioned;
    }

    public BigDecimal getOutstanding() {
        return outstanding;
    }

    public void setOutstanding(BigDecimal outstanding) {
        this.outstanding = outstanding;
    }

    public BigDecimal getEmi() {
        return emi;
    }

    public void setEmi(BigDecimal emi) {
        this.emi = emi;
    }

    public BigDecimal getRate() {
        return rate;
    }

    public void setRate(BigDecimal rate) {
        this.rate = rate;
    }

    public Integer getTenorMonths() {
        return tenorMonths;
    }

    public void setTenorMonths(Integer tenorMonths) {
        this.tenorMonths = tenorMonths;
    }

    public LocalDate getMaturityDate() {
        return maturityDate;
    }

    public void setMaturityDate(LocalDate maturityDate) {
        this.maturityDate = maturityDate;
    }

    public String getSecurity() {
        return security;
    }

    public void setSecurity(String security) {
        this.security = security;
    }

    public void setDeletedAt(OffsetDateTime deletedAt) {
        this.deletedAt = deletedAt;
    }
}
