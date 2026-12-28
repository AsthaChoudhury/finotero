package com.finotero.domain.service.impl;

import com.finotero.domain.entity.CompanyProspect;
import com.finotero.domain.repository.CompanyProspectRepository;
import com.finotero.domain.service.importing.RowResolver;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.util.HashSet;
import java.util.List;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Stream;

/**
 * Moves everything recorded against one customer to another. The caller holds both customers' rows and has checked
 * that they belong to the organisation. Lender files, meetings, tasks and leads follow their deal.
 */
@Component
class CompanyMerger {

    /** A received document beats a query, which beats a pending one. On a tie, one with a file wins. */
    private static final String DOCUMENT_RANK = "(CASE %1$s.status WHEN 'PENDING' THEN 0 WHEN 'QUERY' THEN 2 ELSE 4 END"
            + " + CASE WHEN %1$s.drive_file_url IS NULL AND %1$s.drive_file_id IS NULL THEN 0 ELSE 1 END)";

    private final JdbcTemplate jdbc;
    private final CompanyProspectRepository prospectRepository;

    CompanyMerger(JdbcTemplate jdbc, CompanyProspectRepository prospectRepository) {
        this.jdbc = jdbc;
        this.prospectRepository = prospectRepository;
    }

    void moveAll(UUID source, UUID target, UUID orgId, UUID userId) {
        // The version bump makes a deal edit already under way fail instead of putting the old customer back.
        jdbc.update("UPDATE deals SET company_id = ?, updated_by = ?, updated_at = now(), version = version + 1 "
                + "WHERE company_id = ?", target, userId, source);
        moveDocuments(source, target);
        moveNotes(source, target);
        moveProspects(source, target, orgId);
        moveStars(source, target);
        for (String table : List.of("communications", "company_facilities")) {
            jdbc.update("UPDATE " + table + " SET company_id = ? WHERE company_id = ?", target, source);
        }
        // An import previewed before the merge must still find the customer when it is saved.
        jdbc.update("UPDATE import_rows SET matched_company_id = ? WHERE matched_company_id = ?", target, source);
    }

    /** One record per checklist item: the better one is kept, the other stays with the merged customer. */
    private void moveDocuments(UUID source, UUID target) {
        // Both rows change in one statement, so each takes the other's old values.
        jdbc.update("UPDATE company_documents d SET status = o.status, source = o.source, "
                + "drive_file_id = o.drive_file_id, drive_file_url = o.drive_file_url, updated_at = o.updated_at, "
                + "updated_by = o.updated_by FROM company_documents o "
                + "WHERE o.checklist_item_id = d.checklist_item_id AND ("
                + "(d.company_id = ? AND o.company_id = ? AND " + rank("o") + " > " + rank("d") + ") OR "
                + "(d.company_id = ? AND o.company_id = ? AND " + rank("d") + " > " + rank("o") + "))",
                target, source, source, target);
        jdbc.update("UPDATE company_documents d SET company_id = ? WHERE d.company_id = ? AND NOT EXISTS "
                + "(SELECT 1 FROM company_documents o WHERE o.company_id = ? "
                + "AND o.checklist_item_id = d.checklist_item_id)", target, source, target);
    }

    private static String rank(String alias) {
        return DOCUMENT_RANK.formatted(alias);
    }

    /** The kept customer's pins stay; the other's newest pins fill whatever room is left. */
    private void moveNotes(UUID source, UUID target) {
        jdbc.update("UPDATE company_notes SET pinned_at = NULL WHERE company_id = ? AND id NOT IN ("
                + "SELECT id FROM company_notes WHERE company_id = ? AND deleted_at IS NULL AND pinned_at IS NOT NULL "
                + "ORDER BY pinned_at DESC LIMIT GREATEST(0, ? - (SELECT count(*) FROM company_notes "
                + "WHERE company_id = ? AND deleted_at IS NULL AND pinned_at IS NOT NULL)))",
                source, source, CompanyNoteServiceImpl.MAX_PINNED, target);
        jdbc.update("UPDATE company_notes SET company_id = ? WHERE company_id = ?", target, source);
    }

    /** Leaves out names listed twice and lenders that now have a file. Runs after the deals have moved. */
    private void moveProspects(UUID source, UUID target, UUID orgId) {
        Set<String> taken = new HashSet<>();
        prospectRepository.findLenderNamesWithFile(target, orgId).forEach(n -> taken.add(RowResolver.normalize(n)));
        List<CompanyProspect> all = Stream.concat(prospectRepository.findActive(target, orgId).stream(),
                prospectRepository.findActive(source, orgId).stream()).toList();
        for (CompanyProspect p : all) {
            if (!taken.add(RowResolver.normalize(p.getName()))) {
                jdbc.update("UPDATE company_prospects SET deleted_at = now() WHERE id = ?", p.getId());
            }
        }
        jdbc.update("UPDATE company_prospects SET company_id = ? WHERE company_id = ?", target, source);
    }

    private void moveStars(UUID source, UUID target) {
        jdbc.update("INSERT INTO company_stars (user_id, company_id, organization_id, position, created_at) "
                + "SELECT user_id, ?, organization_id, position, created_at FROM company_stars WHERE company_id = ? "
                + "ON CONFLICT (user_id, company_id) DO NOTHING", target, source);
        jdbc.update("DELETE FROM company_stars WHERE company_id = ?", source);
    }
}
