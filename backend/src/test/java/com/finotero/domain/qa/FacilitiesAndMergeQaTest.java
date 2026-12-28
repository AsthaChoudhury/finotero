package com.finotero.domain.qa;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finotero.domain.dto.company.CompanyRequest;
import com.finotero.domain.dto.deal.DealRequest;
import com.finotero.domain.entity.User;
import com.finotero.domain.enums.EntityType;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.exception.ResourceNotFoundException;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.ArrayList;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.concurrent.Callable;
import java.util.concurrent.ExecutorService;
import java.util.concurrent.Executors;
import java.util.concurrent.Future;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class FacilitiesAndMergeQaTest extends QaTestBase {

    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;

    private Tenant a;
    private Tenant b;
    /** In the same organisation as a, with no deal of their own. */
    private User other;
    /** A second customer of a, with one deal assigned to a's agent. */
    private UUID second;
    private UUID secondDeal;

    @BeforeEach
    void seed() {
        a = tenant("MergeA");
        b = tenant("MergeB");
        other = user(a.org, UserRole.AGENT, "MergeA-other", "agent-password");
        second = companyService.createCompany(new CompanyRequest("MergeA Textile Mills",
                EntityType.PRIVATE_LIMITED_COMPANY, "mills@example.com", "98"), a.orgId(), a.admin.getId()).id();
        secondDeal = dealService.createDeal(dealRequest(second, a.agent.getId()), a.orgId(), a.admin.getId(), true)
                .id();
    }

    @AfterEach
    void cleanUp() {
        Purge.organisation(jdbc, a.orgId());
        Purge.organisation(jdbc, b.orgId());
    }

    private JsonNode send(HttpMethod method, UUID company, String path, User as, Object body, int expected)
            throws Exception {
        MockHttpServletRequestBuilder req = request(method, "/api/v1/companies/" + company + path)
                .header("Authorization", bearer(as));
        if (body != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        }
        String json = mockMvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse()
                .getContentAsString();
        return objectMapper.readTree(json).get("data");
    }

    private JsonNode merge(User as, UUID target, UUID source, int expected) throws Exception {
        return send(HttpMethod.POST, target, "/merge", as, Map.of("sourceId", source), expected);
    }

    private static List<String> values(JsonNode rows, String field) {
        List<String> out = new ArrayList<>();
        rows.forEach(n -> out.add(n.get(field).asText()));
        return out;
    }

    private static Map<String, Object> loan(Object... pairs) {
        Map<String, Object> m = new HashMap<>();
        m.put("lender", "HDFC Bank");
        for (int i = 0; i < pairs.length; i += 2) {
            m.put((String) pairs[i], pairs[i + 1]);
        }
        return m;
    }

    // ---- facilities ----

    @Test
    void facilitiesAreAddedChangedAndRemoved() throws Exception {
        JsonNode list = send(HttpMethod.POST, a.companyId, "/facilities", a.agent, loan("lender", " HDFC   Bank ",
                "type", "Term loan", "sanctioned", 5, "outstanding", 3.25, "emi", 0.0123, "rate", 9.75,
                "tenorMonths", 60, "maturityDate", "2029-03-31", "security", " "), 201);
        JsonNode f = list.get(0);
        assertThat(f.get("lender").asText()).isEqualTo("HDFC Bank");
        assertThat(f.get("emi").decimalValue()).isEqualByComparingTo("0.0123");
        assertThat(f.get("rate").decimalValue()).isEqualByComparingTo("9.75");
        assertThat(f.get("maturityDate").asText()).isEqualTo("2029-03-31");
        assertThat(f.get("security").isNull()).isTrue();

        send(HttpMethod.POST, a.companyId, "/facilities", a.admin, loan("lender", "SBI"), 201);
        String path = "/facilities/" + f.get("id").asText();
        list = send(HttpMethod.PUT, a.companyId, path, a.agent, loan("outstanding", 0), 200);
        assertThat(values(list, "lender")).containsExactly("HDFC Bank", "SBI");
        assertThat(list.get(0).get("outstanding").decimalValue()).isEqualByComparingTo("0");
        assertThat(list.get(0).get("rate").isNull()).isTrue();

        assertThat(values(send(HttpMethod.DELETE, a.companyId, path, a.agent, null, 200), "lender"))
                .containsExactly("SBI");
        send(HttpMethod.DELETE, a.companyId, path, a.agent, null, 404);
    }

    @Test
    void facilityInputIsChecked() throws Exception {
        for (Map<String, Object> bad : List.of(loan("lender", " "), loan("lender", "\u2003"),
                loan("lender", "x".repeat(121)), loan("sanctioned", -1), loan("outstanding", 0.00001),
                loan("rate", 100.5), loan("tenorMonths", 0), loan("maturityDate", "31/03/2029"),
                loan("security", "x".repeat(301)))) {
            send(HttpMethod.POST, a.companyId, "/facilities", a.agent, bad, 400);
        }
        assertThat(send(HttpMethod.GET, a.companyId, "/facilities", a.agent, null, 200)).isEmpty();
    }

    @Test
    void facilitiesFollowTheCustomersAccess() throws Exception {
        String path = "/facilities/" + send(HttpMethod.POST, a.companyId, "/facilities", a.agent, loan(), 201)
                .get(0).get("id").asText();
        for (User outsider : List.of(other, b.admin, b.agent)) {
            send(HttpMethod.GET, a.companyId, "/facilities", outsider, null, 404);
            send(HttpMethod.POST, a.companyId, "/facilities", outsider, loan(), 404);
            send(HttpMethod.PUT, a.companyId, path, outsider, loan(), 404);
            send(HttpMethod.DELETE, a.companyId, path, outsider, null, 404);
        }
        send(HttpMethod.DELETE, b.companyId, path, b.admin, null, 404);

        jdbc.update("UPDATE deals SET assigned_to = NULL WHERE id = ?", a.dealId);
        assertThat(send(HttpMethod.GET, a.companyId, "/facilities", other, null, 200)).hasSize(1);
        send(HttpMethod.POST, a.companyId, "/facilities", other, loan(), 403);
        send(HttpMethod.PUT, a.companyId, path, other, loan(), 403);
        send(HttpMethod.DELETE, a.companyId, path, other, null, 403);
    }

    // ---- merge ----

    @Test
    void mergeMovesDealsFacilitiesAndNames() throws Exception {
        send(HttpMethod.PUT, second, "/former-names", a.admin, Map.of("names", List.of("Old Mills", "mergea textiles")),
                200);
        send(HttpMethod.POST, second, "/facilities", a.admin, loan(), 201);
        jdbc.update("INSERT INTO communications (organization_id, company_id, channel, kind, body, created_by) "
                + "VALUES (?, ?, 'email', 'docs', 'hello', ?)", a.orgId(), second, a.admin.getId());

        JsonNode kept = merge(a.admin, a.companyId, second, 200);

        assertThat(kept.get("name").asText()).isEqualTo("MergeA Textiles");
        assertThat(kept.get("contactEmail").asText()).isEqualTo("mills@example.com");
        assertThat(objectMapper.convertValue(kept.get("formerNames"), String[].class))
                .containsExactly("Old Mills", "MergeA Textile Mills");
        assertThat(dealService.getDealById(secondDeal, a.orgId(), a.admin.getId(), true).companyId())
                .isEqualTo(a.companyId);
        assertThat(send(HttpMethod.GET, a.companyId, "/facilities", a.agent, null, 200)).hasSize(1);
        assertThat(count("communications", a.companyId)).isEqualTo(1);

        send(HttpMethod.GET, second, "", a.admin, null, 404);
        assertThat(jdbc.queryForObject("SELECT merged_into_id FROM companies WHERE id = ? AND deleted_at IS NOT NULL",
                UUID.class, second)).isEqualTo(a.companyId);
        merge(a.admin, a.companyId, second, 404);
    }

    private int count(String table, UUID company) {
        return jdbc.queryForObject("SELECT count(*) FROM " + table + " WHERE company_id = ?", Integer.class, company);
    }

    private UUID checklistItem(String name) {
        return jdbc.queryForObject("INSERT INTO doc_checklist_items (organization_id, entity_type, doc_name) "
                + "VALUES (?, 'PRIVATE_LIMITED_COMPANY', ?) RETURNING id", UUID.class, a.orgId(), name);
    }

    private void document(UUID company, UUID item, String status, String url) {
        jdbc.update("INSERT INTO company_documents (company_id, checklist_item_id, status, drive_file_url) "
                + "VALUES (?, ?, ?::document_status, ?)", company, item, status, url);
    }

    private String documentOn(UUID company, UUID item) {
        return jdbc.queryForObject("SELECT status || ' ' || COALESCE(drive_file_url, '-') FROM company_documents "
                + "WHERE company_id = ? AND checklist_item_id = ?", String.class, company, item);
    }

    @Test
    void mergeKeepsTheBetterDocumentAndLosesNeither() throws Exception {
        UUID better = checklistItem("Better on source");
        UUID worse = checklistItem("Worse on source");
        UUID tie = checklistItem("Same on both");
        UUID only = checklistItem("Only on source");
        document(a.companyId, better, "QUERY", "keep-q");
        document(second, better, "RECEIVED", "src-r");
        document(a.companyId, worse, "RECEIVED", null);
        document(second, worse, "PENDING", "src-p");
        document(a.companyId, tie, "RECEIVED", "keep-t");
        document(second, tie, "RECEIVED", "src-t");
        document(second, only, "SENT", null);

        merge(a.admin, a.companyId, second, 200);

        assertThat(documentOn(a.companyId, better)).isEqualTo("RECEIVED src-r");
        assertThat(documentOn(second, better)).isEqualTo("QUERY keep-q");
        assertThat(documentOn(a.companyId, worse)).isEqualTo("RECEIVED -");
        assertThat(documentOn(second, worse)).isEqualTo("PENDING src-p");
        assertThat(documentOn(a.companyId, tie)).isEqualTo("RECEIVED keep-t");
        assertThat(documentOn(a.companyId, only)).isEqualTo("SENT -");
    }

    private void note(UUID company, String text, boolean pinned) throws Exception {
        send(HttpMethod.POST, company, "/notes", a.admin, Map.of("text", text, "pinned", pinned), 201);
    }

    @Test
    void mergeKeepsEveryNoteAndAtMostTwoPins() throws Exception {
        note(a.companyId, "kept pin", true);
        note(second, "older pin", true);
        note(second, "newer pin", true);
        note(second, "plain", false);

        merge(a.admin, a.companyId, second, 200);

        JsonNode notes = send(HttpMethod.GET, a.companyId, "/notes", a.admin, null, 200);
        assertThat(values(notes, "text")).containsExactlyInAnyOrder("kept pin", "older pin", "newer pin", "plain");
        List<String> pinned = new ArrayList<>();
        notes.forEach(n -> {
            if (n.get("pinned").asBoolean()) {
                pinned.add(n.get("text").asText());
            }
        });
        assertThat(pinned).containsExactlyInAnyOrder("kept pin", "newer pin");
    }

    private void prospect(UUID company, String name) throws Exception {
        send(HttpMethod.POST, company, "/prospects", a.admin, Map.of("name", name), 201);
    }

    @Test
    void mergeListsEachProspectOnceAndDropsLendersWithAFile() throws Exception {
        prospect(a.companyId, "Jungle Capital");
        prospect(second, "JUNGLE capital");
        prospect(second, "Agri Fund");
        // The kept customer already has a file with this lender.
        prospect(second, "MergeA Bank");

        merge(a.admin, a.companyId, second, 200);

        assertThat(values(send(HttpMethod.GET, a.companyId, "/prospects", a.admin, null, 200), "name"))
                .containsExactly("Jungle Capital", "Agri Fund");
    }

    @Test
    void mergeCarriesStarsOver() throws Exception {
        String star = "INSERT INTO company_stars (user_id, company_id, organization_id, position) VALUES (?, ?, ?, ?)";
        jdbc.update(star, a.admin.getId(), a.companyId, a.orgId(), 0);
        jdbc.update(star, a.admin.getId(), second, a.orgId(), 1);
        jdbc.update(star, a.agent.getId(), second, a.orgId(), 4);

        merge(a.admin, a.companyId, second, 200);

        assertThat(count("company_stars", second)).isZero();
        assertThat(jdbc.queryForList("SELECT position FROM company_stars WHERE company_id = ? ORDER BY position",
                Integer.class, a.companyId)).containsExactly(0, 4);
    }

    @Test
    void onlyAnAdminOfTheOrganisationCanMergeTwoCustomers() throws Exception {
        merge(a.agent, a.companyId, second, 403);
        merge(b.admin, a.companyId, second, 404);
        merge(a.admin, a.companyId, b.companyId, 404);
        merge(b.admin, b.companyId, second, 404);
        merge(a.admin, a.companyId, a.companyId, 400);
        send(HttpMethod.POST, a.companyId, "/merge", a.admin, Map.of(), 400);
        send(HttpMethod.GET, second, "", a.admin, null, 200);
    }

    @Test
    void mergingBothWaysAtOnceKeepsOneCustomer() throws Exception {
        List<Callable<Boolean>> jobs = List.of(() -> tryMerge(a.companyId, second), () -> tryMerge(second, a.companyId));
        assertThat(runTogether(jobs)).containsExactlyInAnyOrder(true, false);
        assertThat(jdbc.queryForObject("SELECT count(*) FROM deals d JOIN companies c ON c.id = d.company_id "
                + "WHERE d.organization_id = ? AND c.deleted_at IS NULL", Integer.class, a.orgId())).isEqualTo(2);
    }

    @Test
    void aDealAddedDuringAMergeIsNeverLeftOnTheMergedCustomer() throws Exception {
        DealRequest request = dealRequest(second, a.agent.getId());
        List<Callable<Boolean>> jobs = new ArrayList<>();
        jobs.add(() -> tryMerge(a.companyId, second));
        for (int i = 0; i < 5; i++) {
            jobs.add(() -> {
                try {
                    dealService.createDeal(request, a.orgId(), a.admin.getId(), true);
                    return true;
                } catch (ResourceNotFoundException e) {
                    return false;
                }
            });
        }
        assertThat(runTogether(jobs).get(0)).isTrue();
        assertThat(count("deals", second)).isZero();
    }

    private boolean tryMerge(UUID target, UUID source) {
        try {
            companyService.mergeCompany(target, source, a.orgId(), a.admin.getId());
            return true;
        } catch (ResourceNotFoundException e) {
            return false;
        }
    }

    private static List<Boolean> runTogether(List<Callable<Boolean>> jobs) throws Exception {
        ExecutorService pool = Executors.newFixedThreadPool(jobs.size());
        try {
            List<Boolean> out = new ArrayList<>();
            for (Future<Boolean> f : pool.invokeAll(jobs)) {
                out.add(f.get());
            }
            return out;
        } finally {
            pool.shutdownNow();
        }
    }
}
