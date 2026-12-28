package com.finotero.domain.entity;

import com.finotero.domain.dto.pitch.Highlights;
import jakarta.persistence.*;
import org.hibernate.annotations.JdbcTypeCode;
import org.hibernate.type.SqlTypes;

import java.time.OffsetDateTime;
import java.util.List;
import java.util.Map;
import java.util.UUID;

/** What goes on a customer's one-pager. */
@Entity
@Table(name = "company_highlights")
public class CompanyHighlights {

    @Id
    @Column(name = "company_id")
    private UUID companyId;

    @Column(name = "organization_id", nullable = false, updatable = false)
    private UUID organizationId;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(columnDefinition = "jsonb")
    private List<Highlights.Pick> picks;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<String> seen;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private Map<String, Highlights.Fact> facts;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<Highlights.Other> others;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<Highlights.Section> sections;

    @JdbcTypeCode(SqlTypes.JSON)
    @Column(nullable = false, columnDefinition = "jsonb")
    private List<Highlights.Contact> contacts;

    /** Raised by hand, under the lock on the customer. */
    @Column(nullable = false)
    private long version;

    @Column(name = "updated_by", nullable = false)
    private UUID updatedBy;

    @Column(name = "created_at", nullable = false, updatable = false)
    private OffsetDateTime createdAt = OffsetDateTime.now();

    @Column(name = "updated_at", nullable = false)
    private OffsetDateTime updatedAt = OffsetDateTime.now();

    protected CompanyHighlights() {
    }

    public CompanyHighlights(UUID companyId, UUID organizationId) {
        this.companyId = companyId;
        this.organizationId = organizationId;
    }

    public void change(Highlights h, UUID userId) {
        this.picks = h.picks();
        this.seen = h.seen();
        this.facts = h.facts();
        this.others = h.others();
        this.sections = h.sections();
        this.contacts = h.contacts();
        this.version++;
        this.updatedBy = userId;
        this.updatedAt = OffsetDateTime.now();
    }

    public long getVersion() {
        return version;
    }

    public Highlights toDto() {
        return new Highlights(picks, seen, facts, others, sections, contacts, version);
    }
}
