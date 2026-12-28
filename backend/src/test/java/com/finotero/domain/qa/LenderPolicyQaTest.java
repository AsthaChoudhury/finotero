package com.finotero.domain.qa;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finotero.domain.dto.application.CreateApplicationRequestDto;
import com.finotero.domain.dto.company.CompanyRequest;
import com.finotero.domain.entity.User;
import com.finotero.domain.enums.EntityType;
import com.finotero.domain.enums.UserRole;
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

import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class LenderPolicyQaTest extends QaTestBase {

    private static final String POLICIES = "/api/v1/lender-policies";

    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;

    private Tenant a;
    private Tenant b;
    /** In the same organisation as a, with a customer and lender file of their own. */
    private User other;
    private UUID otherCompany;
    private UUID otherFile;

    @BeforeEach
    void seed() {
        a = tenant("PolA");
        b = tenant("PolB");
        other = user(a.org, UserRole.AGENT, "PolA-other", "agent-password");
        otherCompany = companyService.createCompany(new CompanyRequest("Hidden Foods",
                EntityType.PRIVATE_LIMITED_COMPANY, null, null), a.orgId(), a.admin.getId()).id();
        UUID deal = dealService.createDeal(dealRequest(otherCompany, other.getId()), a.orgId(), a.admin.getId(), true)
                .id();
        otherFile = applicationService.createApplication(new CreateApplicationRequestDto(deal, a.lenderId,
                a.productId, new BigDecimal("7.35"), null, null, null), a.orgId(), a.admin.getId(), true).id();
    }

    @AfterEach
    void cleanUp() {
        Purge.organisation(jdbc, a.orgId());
        Purge.organisation(jdbc, b.orgId());
    }

    private JsonNode send(HttpMethod method, String path, User as, Object body, int expected) throws Exception {
        MockHttpServletRequestBuilder req = request(method, path).header("Authorization", bearer(as));
        if (body != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        }
        String json = mockMvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse()
                .getContentAsString();
        return objectMapper.readTree(json).get("data");
    }

    private static Map<String, Object> map(Object... pairs) {
        Map<String, Object> m = new HashMap<>();
        for (int i = 0; i < pairs.length; i += 2) {
            m.put((String) pairs[i], pairs[i + 1]);
        }
        return m;
    }

    private Map<String, Object> policy(Object... criteria) {
        return map("lenderId", a.lenderId, "name", "Term loan", "kind", "TERM", "productIds", List.of(a.productId),
                "criteria", map(criteria), "policyDate", "2026-10-01");
    }

    private static Map<String, Object> with(Map<String, Object> base, String key, Object value) {
        Map<String, Object> m = new HashMap<>(base);
        m.put(key, value);
        return m;
    }

    // ---- policies ----

    @Test
    void policiesAreAddedChangedAndRemovedWithHistory() throws Exception {
        Map<String, Object> body = policy("ticketMin", 1, "ticketMax", 25.5, "minDscr", null, "minRating", "BBB-",
                "familiesOut", List.of("realty", "realty"), "unratedOk", false, "bureau", "  ");
        body.put("name", "  Term   loan ");
        JsonNode saved = send(HttpMethod.POST, POLICIES, a.admin, body, 201);
        assertThat(saved.get("name").asText()).isEqualTo("Term loan");
        assertThat(saved.get("version").asInt()).isEqualTo(1);
        JsonNode rules = saved.get("criteria");
        assertThat(rules.get("ticketMax").decimalValue()).isEqualByComparingTo("25.5");
        assertThat(rules.get("familiesOut")).hasSize(1);
        assertThat(rules.has("minDscr") || rules.has("unratedOk") || rules.has("bureau")).isFalse();

        send(HttpMethod.POST, POLICIES, a.admin, with(body, "name", "TERM LOAN"), 409);
        String path = POLICIES + "/" + saved.get("id").asText();
        Map<String, Object> change = with(policy("maxDe", 3), "version", 1);
        assertThat(send(HttpMethod.PUT, path, a.admin, change, 200).get("version").asInt()).isEqualTo(2);
        send(HttpMethod.PUT, path, a.admin, change, 409);
        send(HttpMethod.PUT, path, a.admin, with(change, "version", null), 409);
        assertThat(jdbc.queryForObject("SELECT before->'criteria'->>'ticketMax' FROM lender_policy_history "
                + "WHERE version = 1 AND policy_id = ?::uuid", String.class, saved.get("id").asText()))
                .isEqualTo("25.5");

        send(HttpMethod.DELETE, path, a.admin, null, 200);
        send(HttpMethod.DELETE, path, a.admin, null, 404);
        assertThat(send(HttpMethod.GET, POLICIES, a.admin, null, 200)).isEmpty();
        send(HttpMethod.POST, POLICIES, a.admin, body, 201);
    }

    @Test
    void rulesAreChecked() throws Exception {
        for (Map<String, Object> bad : List.of(policy(), policy("maxDe", null), policy("madeUp", 1),
                policy("maxDe", -1), policy("maxDe", "3"), policy("maxDe", 1.234), policy("maxDe", 1e300),
                policy("ticketMin", 5, "ticketMax", 2), policy("patPositiveYears", 0), policy("tenorMonths", 1.5),
                policy("minRating", "A1+"), policy("familiesOut", List.of("spaceships")),
                policy("familiesOut", "realty"), policy("entityTypes", List.of("LLP")), policy("unratedOk", "yes"),
                policy("bureau", "x".repeat(301)),
                with(policy("maxDe", 3), "policyDate", LocalDate.now().plusDays(3).toString()),
                with(policy("maxDe", 3), "name", " "), with(policy("maxDe", 3), "kind", "GUESS"))) {
            send(HttpMethod.POST, POLICIES, a.admin, bad, 400);
        }
        send(HttpMethod.POST, POLICIES, a.admin, with(policy("maxDe", 3), "productIds", List.of(b.productId)), 404);
        assertThat(send(HttpMethod.GET, POLICIES, a.admin, null, 200)).isEmpty();
    }

    @Test
    void everyoneReadsAndOnlyTheirAdminsChange() throws Exception {
        Map<String, Object> body = policy("maxDe", 3);
        String path = POLICIES + "/" + send(HttpMethod.POST, POLICIES, a.admin, body, 201).get("id").asText();
        assertThat(send(HttpMethod.GET, POLICIES, a.agent, null, 200)).hasSize(1);
        assertThat(send(HttpMethod.GET, POLICIES, b.admin, null, 200)).isEmpty();
        send(HttpMethod.POST, POLICIES, a.agent, body, 403);
        send(HttpMethod.PUT, path, a.agent, with(body, "version", 1), 403);
        send(HttpMethod.DELETE, path, a.agent, null, 403);
        send(HttpMethod.POST, POLICIES, b.admin, body, 404);
        send(HttpMethod.PUT, path, b.admin, with(body, "version", 1), 404);
        send(HttpMethod.DELETE, path, b.admin, null, 404);
    }

    // ---- decline reasons ----

    @Test
    void declineReasonsGoOnRejectedFilesOnly() throws Exception {
        String path = "/api/v1/applications/" + a.applicationId + "/decline";
        Map<String, Object> body = map("reasons", List.of("sector", "leverage", "sector"), "note", "  Too geared ");
        send(HttpMethod.PUT, path, a.agent, body, 400);
        jdbc.update("UPDATE applications SET status = 'REJECTED' WHERE id = ?", a.applicationId);

        JsonNode saved = send(HttpMethod.PUT, path, a.agent, body, 200);
        assertThat(saved.get("declineReasons")).hasSize(2);
        assertThat(saved.get("declineNote").asText()).isEqualTo("Too geared");
        send(HttpMethod.PUT, path, a.agent, map("reasons", List.of("mood")), 400);
        send(HttpMethod.PUT, path, other, body, 403);
        send(HttpMethod.PUT, path, b.admin, body, 404);

        // Editing the file's other details leaves them alone.
        assertThat(send(HttpMethod.PUT, "/api/v1/applications/" + a.applicationId, a.agent, map("loggedAmount", 2),
                200).get("declineReasons")).hasSize(2);
        saved = send(HttpMethod.PUT, path, a.agent, map("reasons", List.of()), 200);
        assertThat(saved.get("declineReasons")).isEmpty();
        assertThat(saved.get("declineNote").isNull()).isTrue();
    }

    // ---- credit profile ----

    @Test
    void creditProfileFollowsTheCustomersAccessAndSurvivesAMerge() throws Exception {
        String path = "/api/v1/companies/" + a.companyId + "/credit-profile";
        JsonNode saved = send(HttpMethod.PUT, path, a.agent, map("establishedYear", 2012, "creditRating", "BBB-"),
                200);
        assertThat(saved.get("establishedYear").asInt()).isEqualTo(2012);
        assertThat(saved.get("creditRating").asText()).isEqualTo("BBB-");
        send(HttpMethod.PUT, path, a.agent, map("establishedYear", 1700), 400);
        send(HttpMethod.PUT, path, a.agent, map("establishedYear", LocalDate.now().getYear() + 1), 400);
        send(HttpMethod.PUT, path, a.agent, map("creditRating", "A1+"), 400);
        send(HttpMethod.PUT, path, other, map("establishedYear", 2000), 403);
        send(HttpMethod.PUT, path, b.admin, map("establishedYear", 2000), 404);

        String otherPath = "/api/v1/companies/" + otherCompany;
        send(HttpMethod.PUT, otherPath + "/credit-profile", other, map("establishedYear", 1999), 200);
        JsonNode kept = send(HttpMethod.POST, otherPath + "/merge", a.admin, map("sourceId", a.companyId), 200);
        assertThat(kept.get("establishedYear").asInt()).isEqualTo(1999);
        assertThat(kept.get("creditRating").asText()).isEqualTo("BBB-");
    }

    // ---- evidence ----

    private JsonNode evidence(User as, UUID company) throws Exception {
        return send(HttpMethod.GET, "/api/v1/companies/" + company + "/lender-evidence", as, null, 200);
    }

    private static JsonNode row(JsonNode rows, boolean same) {
        assertThat(rows).hasSize(2);
        return rows.get(0).get("sameCustomer").asBoolean() == same ? rows.get(0) : rows.get(1);
    }

    @Test
    void agentsLearnFromOtherFilesWithoutLearningWhose() throws Exception {
        send(HttpMethod.PUT, "/api/v1/companies/" + otherCompany + "/business-type", other,
                map("businessType", "mfg_food"), 200);
        jdbc.update("UPDATE applications SET status = 'DISBURSED', sanctioned_amount = 7.35, "
                + "outcome_date = '2026-05-01', lender_remarks = 'Hidden Foods approved' WHERE id = ?", otherFile);

        JsonNode rows = evidence(a.agent, a.companyId);
        JsonNode hidden = row(rows, false);
        assertThat(hidden.get("customerName").isNull()).isTrue();
        assertThat(hidden.get("decidedOn").isNull()).isTrue();
        assertThat(hidden.get("outcome").asText()).isEqualTo("WON");
        assertThat(hidden.get("pastLogin").asBoolean()).isTrue();
        assertThat(hidden.get("businessType").asText()).isEqualTo("mfg_food");
        assertThat(hidden.get("ticketFrom").asInt()).isEqualTo(5);
        assertThat(hidden.get("ticketTo").asInt()).isEqualTo(10);
        assertThat(rows.toString()).doesNotContain("Hidden").doesNotContain("7.35")
                .doesNotContain(otherCompany.toString()).doesNotContain(otherFile.toString());
        assertThat(row(rows, true).get("customerName").asText()).isEqualTo("PolA Textiles");

        assertThat(row(evidence(a.admin, a.companyId), false).get("customerName").asText()).isEqualTo("Hidden Foods");
        for (User outsider : List.of(other, b.admin, b.agent)) {
            send(HttpMethod.GET, "/api/v1/companies/" + a.companyId + "/lender-evidence", outsider, null, 404);
        }
        assertThat(evidence(b.admin, b.companyId)).hasSize(1);
    }

    @Test
    void outcomesAreReadFromTheStageAndHistory() throws Exception {
        assertThat(row(evidence(a.admin, a.companyId), true).get("outcome").asText()).isEqualTo("LIVE");
        assertThat(row(evidence(a.admin, a.companyId), true).get("pastLogin").asBoolean()).isFalse();

        jdbc.update("UPDATE applications SET status = 'REJECTED', outcome_date = '2026-06-02', "
                + "decline_reasons = '{sector}' WHERE id = ?", a.applicationId);
        jdbc.update("INSERT INTO application_stage_history (application_id, from_status, to_status, changed_by, "
                + "changed_at) VALUES (?, 'DOCS', 'LOGIN', ?, now())", a.applicationId, a.admin.getId());
        JsonNode mine = row(evidence(a.admin, a.companyId), true);
        assertThat(mine.get("outcome").asText()).isEqualTo("DECLINED");
        assertThat(mine.get("pastLogin").asBoolean()).isTrue();
        assertThat(mine.get("declineReasons").get(0).asText()).isEqualTo("sector");
        assertThat(mine.get("decidedOn").asText()).isEqualTo("2026-06-02");
        assertThat(mine.get("ticketFrom").isNull()).isTrue();

        // Sanction Awaited is not a yes yet. A sanctioned amount is, even if the customer then left.
        jdbc.update("UPDATE applications SET status = 'SANCTION' WHERE id = ?", a.applicationId);
        assertThat(row(evidence(a.admin, a.companyId), true).get("outcome").asText()).isEqualTo("LIVE");
        jdbc.update("UPDATE applications SET status = 'CUSTREJ', sanctioned_amount = 150 WHERE id = ?",
                a.applicationId);
        mine = row(evidence(a.admin, a.companyId), true);
        assertThat(mine.get("outcome").asText()).isEqualTo("WON");
        assertThat(mine.get("ticketFrom").asInt()).isEqualTo(100);
        assertThat(mine.get("ticketTo").isNull()).isTrue();

        jdbc.update("UPDATE applications SET deleted_at = now() WHERE id = ?", a.applicationId);
        assertThat(evidence(a.admin, a.companyId)).hasSize(1);
    }
}
