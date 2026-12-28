package com.finotero.domain.entity;

import com.finotero.domain.enums.PolicyKind;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.LocalDate;
import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** The rules a lender applies to one of its products. Amounts are in crore. */
@Entity
@Table(name = "lender_policies")
public class LenderPolicy {

    @Id
    @GeneratedValue(strategy = GenerationType.UUID)
    private UUID id;

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @Column(name = "lender_id", nullable = false, updatable = false)
    private UUID lenderId;

    @Column(nullable = false, columnDefinition = "TEXT")
    private String name;

    @Enumerated(EnumType.STRING)
    @Column(nullable = false, columnDefinition = "TEXT")
    private PolicyKind kind;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(name = "product_ids", nullable = false, columnDefinition = "jsonb")
    private List<UUID> productIds;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Object> criteria;

    @Column(name = "policy_date", nullable = false)
    private LocalDate policyDate;

    @Column(columnDefinition = "TEXT")
    private String source;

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

    protected LenderPolicy() {
    }

    public LenderPolicy(UUID organizationId, UUID lenderId, UUID createdBy) {
        this.organizationId = organizationId;
        this.lenderId = lenderId;
        this.createdBy = createdBy;
    }

    public void change(String name, PolicyKind kind, List<UUID> productIds, Map<String, Object> criteria,
            LocalDate policyDate, String source, String notes, UUID userId) {
        this.name = name;
        this.kind = kind;
        this.productIds = productIds;
        this.criteria = criteria;
        this.policyDate = policyDate;
        this.source = source;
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

    public UUID getLenderId() {
        return lenderId;
    }

    public String getName() {
        return name;
    }

    public PolicyKind getKind() {
        return kind;
    }

    public List<UUID> getProductIds() {
        return productIds;
    }

    public Map<String, Object> getCriteria() {
        return criteria;
    }

    public LocalDate getPolicyDate() {
        return policyDate;
    }

    public String getSource() {
        return source;
    }

    public String getNotes() {
        return notes;
    }

    public long getVersion() {
        return version;
    }

    public OffsetDateTime getUpdatedAt() {
        return updatedAt;
    }
}
