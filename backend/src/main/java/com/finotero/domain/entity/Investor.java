package com.finotero.domain.entity;

import com.finotero.domain.enums.InvestorKind;
import jakarta.persistence.*;

import java.math.BigDecimal;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.UUID;

/** Someone who may fund a customer, and what they said they look for. Amounts are in crore. */
@Entity
@Table(name = "investors")
public class Investor {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "TEXT")
    private InvestorKind kind;

    @Column(name = "ticket_min")
    private BigDecimal ticketMin;

    @Column(name = "ticket_max")
    private BigDecimal ticketMax;

    @Column(nullable = false, columnDefinition = "text[]")
    private List<String> industries = List.of();

    @Column(columnDefinition = "TEXT")
    private String stages;

    @Column(columnDefinition = "TEXT")
    private String notes;

    @Column(nullable = false)
    private long version;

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

    protected Investor() {
    }

    public Investor(UUID organizationId, UUID createdBy) {
        this.organizationId = organizationId;
        this.createdBy = createdBy;
    }

    public void change(String name, InvestorKind kind, BigDecimal ticketMin, BigDecimal ticketMax,
            List<String> industries, String stages, String notes, UUID userId) {
        this.name = name;
        this.kind = kind;
        this.ticketMin = ticketMin;
        this.ticketMax = ticketMax;
        this.industries = industries;
        this.stages = stages;
        this.notes = notes;
        this.version++;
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

    public String getName() {
        return name;
    }

    public InvestorKind getKind() {
        return kind;
    }

    public BigDecimal getTicketMin() {
        return ticketMin;
    }

    public BigDecimal getTicketMax() {
        return ticketMax;
    }

    public List<String> getIndustries() {
        return industries;
    }

    public String getStages() {
        return stages;
    }

    public String getNotes() {
        return notes;
    }

    public long getVersion() {
        return version;
    }
}
