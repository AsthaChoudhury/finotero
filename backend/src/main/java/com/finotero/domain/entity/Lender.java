package com.finotero.domain.entity;

import com.finotero.domain.enums.LenderAgreementStatus;
import jakarta.persistence.*;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.UUID;

import org.hibernate.annotations.JdbcType;
import org.hibernate.dialect.PostgreSQLEnumJdbcType;

@Entity
@Table(name = "lenders")
public class Lender {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "organization_id", nullable = false)
    private Organization organization;

    @Column(nullable = false)
    private String name;

    @Column(name = "spoc_name")
    private String spocName;

    @Column(name = "spoc_email")
    private String spocEmail;

    @Column(name = "payout_percentage", precision = 6, scale = 3)
    private BigDecimal payoutPercentage;

    @Enumerated(EnumType.STRING)
    @JdbcType(PostgreSQLEnumJdbcType.class)
    @Column(name = "agreement_status", nullable = false, columnDefinition = "lender_agreement_status")
    private LenderAgreementStatus agreementStatus = LenderAgreementStatus.DRAFT;

    @Column(name = "agreement_text")
    private String agreementText;

    @Column(name = "agreement_date")
    private LocalDate agreementDate;

    @Column(name = "agreement_valid_until")
    private LocalDate agreementValidUntil;

    @Column(name = "approved_at")
    private OffsetDateTime approvedAt;

    @Column(name = "sent_at")
    private OffsetDateTime sentAt;

    @Column(name = "live_at")
    private OffsetDateTime liveAt;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "created_by")
    private User createdBy;

    @ManyToOne(fetch = FetchType.LAZY)
    @JoinColumn(name = "updated_by")
    private User updatedBy;

    @Column(name = "deleted_at")
    private OffsetDateTime deletedAt;

    @PreUpdate
    public void preUpdate() {
        this.updatedAt = OffsetDateTime.now();
    }

    // Getters and Setters
    public UUID getId() {
        return id;
    }

    public void setId(UUID id) {
        this.id = id;
    }

    public Organization getOrganization() {
        return organization;
    }

    public void setOrganization(Organization organization) {
        this.organization = organization;
    }

    public String getName() {
        return name;
    }

    public void setName(String name) {
        this.name = name;
    }

    public String getSpocName() {
        return spocName;
    }

    public void setSpocName(String spocName) {
        this.spocName = spocName;
    }

    public String getSpocEmail() {
        return spocEmail;
    }

    public void setSpocEmail(String spocEmail) {
        this.spocEmail = spocEmail;
    }

    public BigDecimal getPayoutPercentage() {
        return payoutPercentage;
    }

    public void setPayoutPercentage(BigDecimal payoutPercentage) {
        this.payoutPercentage = payoutPercentage;
    }

    public LenderAgreementStatus getAgreementStatus() {
        return agreementStatus;
    }

    public void setAgreementStatus(LenderAgreementStatus agreementStatus) {
        this.agreementStatus = agreementStatus;
    }

    public String getAgreementText() {
        return agreementText;
    }

    public void setAgreementText(String agreementText) {
        this.agreementText = agreementText;
    }

    public LocalDate getAgreementDate() {
        return agreementDate;
    }

    public void setAgreementDate(LocalDate agreementDate) {
        this.agreementDate = agreementDate;
    }

    public LocalDate getAgreementValidUntil() {
        return agreementValidUntil;
    }

    public void setAgreementValidUntil(LocalDate agreementValidUntil) {
        this.agreementValidUntil = agreementValidUntil;
    }

    public OffsetDateTime getApprovedAt() {
        return approvedAt;
    }

    public void setApprovedAt(OffsetDateTime approvedAt) {
        this.approvedAt = approvedAt;
    }

    public OffsetDateTime getSentAt() {
        return sentAt;
    }

    public void setSentAt(OffsetDateTime sentAt) {
        this.sentAt = sentAt;
    }

    public OffsetDateTime getLiveAt() {
        return liveAt;
    }

    public void setLiveAt(OffsetDateTime liveAt) {
        this.liveAt = liveAt;
    }

    public OffsetDateTime getCreatedAt() {
        return createdAt;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }

    public User getCreatedBy() {
        return createdBy;
    }

    public void setCreatedBy(User createdBy) {
        this.createdBy = createdBy;
    }

    public User getUpdatedBy() {
        return updatedBy;
    }

    public void setUpdatedBy(User updatedBy) {
        this.updatedBy = updatedBy;
    }

    public OffsetDateTime getDeletedAt() {
        return deletedAt;
    }

    public void setDeletedAt(OffsetDateTime deletedAt) {
        this.deletedAt = deletedAt;
    }
}