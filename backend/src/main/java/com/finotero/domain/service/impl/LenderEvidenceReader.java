package com.finotero.domain.service.impl;

import com.finotero.domain.dto.lenderpolicy.LenderEvidence;
import com.finotero.domain.dto.lenderpolicy.LenderEvidence.Outcome;
import com.finotero.domain.enums.ApplicationStatus;
import com.finotero.domain.repository.CompanyRepository;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.sql.ResultSet;
import java.sql.SQLException;
import java.time.LocalDate;
import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

/**
 * Reads every lender file in the organisation as evidence about its lender. An agent gets all of them, but learns
 * nothing that names a customer they cannot see.
 */
@Component
class LenderEvidenceReader {

    /** Edges of the ranges amounts are given in, in crore. */
    private static final int[] TICKET_EDGES = {0, 1, 2, 5, 10, 25, 50, 100};

    /** Login and everything after it, without the stages a file is parked in. */
    private static final String PAST_LOGIN =
            "('LOGIN', 'FEEDBACK', 'QUERIES', 'PD', 'LEGAL', 'SANCTION', 'TS', 'DISBPEND', 'DISBURSED')";

    private static final String FILES = "SELECT a.lender_id, d.company_id, c.name, c.business_type, a.product_id, "
            + "a.status::text AS status, a.sanctioned_amount, a.logged_amount, a.outcome_date, "
            + "a.decline_reasons, "
            + "(a.login_date IS NOT NULL OR a.status::text IN " + PAST_LOGIN
            + " OR a.hold_from_status::text IN " + PAST_LOGIN
            + " OR EXISTS (SELECT 1 FROM application_stage_history h WHERE h.application_id = a.id "
            + "AND h.to_status::text IN " + PAST_LOGIN + ")) AS past_login "
            + "FROM applications a JOIN deals d ON d.id = a.deal_id JOIN companies c ON c.id = d.company_id "
            + "WHERE a.organization_id = ? AND a.lender_id IS NOT NULL AND a.deleted_at IS NULL "
            + "AND d.deleted_at IS NULL AND c.deleted_at IS NULL ORDER BY a.stage_at DESC, a.id";

    private record Row(UUID lenderId, UUID companyId, String company, String businessType, UUID productId,
            ApplicationStatus status, BigDecimal sanctioned, BigDecimal logged, LocalDate decidedOn, List<String> reasons,
            boolean pastLogin) {
    }

    private final JdbcTemplate jdbc;
    private final CompanyRepository companyRepository;

    LenderEvidenceReader(JdbcTemplate jdbc, CompanyRepository companyRepository) {
        this.jdbc = jdbc;
        this.companyRepository = companyRepository;
    }

    List<LenderEvidence> read(UUID companyId, UUID orgId, UUID userId, boolean isAdmin) {
        List<Row> rows = jdbc.query(FILES, (rs, i) -> row(rs), orgId);
        Set<UUID> companies = rows.stream().map(Row::companyId).collect(Collectors.toSet());
        Set<UUID> visible = isAdmin || companies.isEmpty() ? companies
                : new HashSet<>(companyRepository.filterVisibleToAgent(companies, orgId, userId));
        return rows.stream().map(r -> evidence(r, r.companyId().equals(companyId), visible.contains(r.companyId())))
                .toList();
    }

    private LenderEvidence evidence(Row r, boolean same, boolean visible) {
        Outcome outcome = outcome(r);
        Integer from = null;
        Integer to = null;
        BigDecimal amount = r.sanctioned() != null && r.sanctioned().signum() > 0 ? r.sanctioned() : r.logged();
        if (outcome == Outcome.WON && amount != null && amount.signum() > 0) {
            int i = TICKET_EDGES.length - 1;
            while (amount.compareTo(BigDecimal.valueOf(TICKET_EDGES[i])) <= 0) {
                i--;
            }
            from = TICKET_EDGES[i];
            to = i + 1 < TICKET_EDGES.length ? TICKET_EDGES[i + 1] : null;
        }
        return new LenderEvidence(r.lenderId(), same, visible ? r.company() : null, r.businessType(), r.productId(),
                outcome, r.pastLogin(), outcome == Outcome.DECLINED ? r.reasons() : List.of(),
                same ? r.decidedOn() : null, from, to);
    }

    /** A sanctioned amount counts as a yes even when the customer walked away later. */
    private static Outcome outcome(Row r) {
        boolean sanctioned = r.sanctioned() != null && r.sanctioned().signum() > 0;
        return switch (r.status()) {
            case REJECTED -> Outcome.DECLINED;
            case TS, DISBPEND, DISBURSED -> Outcome.WON;
            case CUSTREJ -> sanctioned ? Outcome.WON : Outcome.CUSTOMER_DROPPED;
            case HOLD -> sanctioned ? Outcome.WON : Outcome.HOLD;
            default -> sanctioned ? Outcome.WON : Outcome.LIVE;
        };
    }

    private static Row row(ResultSet rs) throws SQLException {
        return new Row(rs.getObject("lender_id", UUID.class), rs.getObject("company_id", UUID.class),
                rs.getString("name"), rs.getString("business_type"), rs.getObject("product_id", UUID.class),
                ApplicationStatus.valueOf(rs.getString("status")), rs.getBigDecimal("sanctioned_amount"),
                rs.getBigDecimal("logged_amount"), rs.getObject("outcome_date", LocalDate.class),
                List.of((String[]) rs.getArray("decline_reasons").getArray()), rs.getBoolean("past_login"));
    }
}
