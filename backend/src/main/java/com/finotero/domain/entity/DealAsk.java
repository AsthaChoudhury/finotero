package com.finotero.domain.entity;

import com.finotero.domain.dto.pitch.Ask;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.UUID;

/** What a one-pager asks for, on a deal or on one of its lender files. */
@Entity
@Table(name = "deal_asks")
public class DealAsk {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "deal_id", nullable = false, updatable = false)
    private UUID dealId;

    /** Null for the deal's own ask. */
    @Column(name = "application_id", updatable = false)
    private UUID applicationId;

    @Column(precision = 14, scale = 4)
    private BigDecimal amount;

    @Column(name = "up_to", nullable = false)
    private boolean upTo;

    @Column(columnDefinition = "TEXT")
    private String product;

    @Column(columnDefinition = "TEXT")
    private String tenor;

    @Column(columnDefinition = "TEXT")
    private String purpose;

    @Column(columnDefinition = "TEXT")
    private String security;

    @Column(name = "updated_by", nullable = false)
    private UUID updatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    protected DealAsk() {
    }

    public DealAsk(UUID organizationId, UUID dealId, UUID applicationId) {
        this.organizationId = organizationId;
        this.dealId = dealId;
        this.applicationId = applicationId;
    }

    public void change(Ask ask, UUID userId) {
        this.amount = ask.amount();
        this.upTo = ask.upTo();
        this.product = clean(ask.product());
        this.tenor = clean(ask.tenor());
        this.purpose = clean(ask.purpose());
        this.security = clean(ask.security());
        this.updatedBy = userId;
        this.updatedAt = OffsetDateTime.now();
    }

    private static String clean(String text) {
        return text == null || text.isBlank() ? null : text.strip();
    }

    public UUID getDealId() {
        return dealId;
    }

    public UUID getApplicationId() {
        return applicationId;
    }

    public Ask toDto() {
        return new Ask(dealId, applicationId, amount, upTo, product, tenor, purpose, security);
    }
}
