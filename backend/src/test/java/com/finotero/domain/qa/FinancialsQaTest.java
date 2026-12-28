package com.finotero.domain.qa;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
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

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class FinancialsQaTest extends QaTestBase {

    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;

    private Tenant a;
    private Tenant b;
    /** In the same organisation as a, with no deal of their own. */
    private User other;

    @BeforeEach
    void seed() {
        a = tenant("FinA");
        b = tenant("FinB");
        other = user(a.org, UserRole.AGENT, "FinA-other", "agent-password");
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

    private static Map<String, Object> year(int year, String basis, Object... figures) {
        Map<String, Object> f = new HashMap<>();
        for (int i = 0; i < figures.length; i += 2) {
            f.put((String) figures[i], figures[i + 1]);
        }
        return new HashMap<>(Map.of("year", year, "basis", basis, "figures", f));
    }

    private static Map<String, Object> type(String businessType) {
        Map<String, Object> m = new HashMap<>();
        m.put("businessType", businessType);
        return m;
    }

    @Test
    void yearsAreAddedChangedAndRemoved() throws Exception {
        send(HttpMethod.POST, a.companyId, "/financials", a.agent, year(2026, "PROVISIONAL", "revenue", 12.5), 201);
        Map<String, Object> older = year(2025, "AUDITED", "revenue", 10, "pat", -0.0000001, "crar", 15.25,
                "employees", 40, "cash", 0, "rent", null);
        older.put("source", "  Audited   FS ");
        JsonNode list = send(HttpMethod.POST, a.companyId, "/financials", a.agent, older, 201);

        assertThat(list).hasSize(2);
        JsonNode first = list.get(0);
        assertThat(first.get("year").asInt()).isEqualTo(2025);
        assertThat(first.get("source").asText()).isEqualTo("Audited FS");
        assertThat(first.get("figures").get("pat").decimalValue()).isEqualByComparingTo("-0.0000001");
        assertThat(first.get("figures").get("cash").decimalValue()).isEqualByComparingTo("0");
        assertThat(first.get("figures").has("rent")).isFalse();

        String path = "/financials/" + list.get(1).get("id").asText();
        send(HttpMethod.POST, a.companyId, "/financials", a.agent, year(2026, "AUDITED", "revenue", 1), 409);
        send(HttpMethod.PUT, a.companyId, path, a.agent, year(2025, "AUDITED", "revenue", 1), 409);
        list = send(HttpMethod.PUT, a.companyId, path, a.agent, year(2026, "AUDITED", "pat", 1), 200);
        assertThat(list.get(1).get("basis").asText()).isEqualTo("AUDITED");
        assertThat(list.get(1).get("figures").has("revenue")).isFalse();

        assertThat(send(HttpMethod.DELETE, a.companyId, path, a.agent, null, 200)).hasSize(1);
        send(HttpMethod.DELETE, a.companyId, path, a.agent, null, 404);
        send(HttpMethod.POST, a.companyId, "/financials", a.agent, year(2026, "AUDITED", "revenue", 1), 201);
    }

    @Test
    void figuresAreChecked() throws Exception {
        Map<String, Object> longSource = year(2026, "AUDITED", "revenue", 1);
        longSource.put("source", "x".repeat(201));
        for (Map<String, Object> bad : List.of(year(2026, "AUDITED"), year(2026, "AUDITED", "revenue", null),
                year(2026, "AUDITED", "madeUp", 1), year(2026, "AUDITED", "revenue", -1),
                year(2026, "AUDITED", "revenue", 0.00000001), year(2026, "AUDITED", "revenue", 1e300),
                year(2026, "AUDITED", "employees", 1.5), year(2026, "AUDITED", "gnpa", 1001),
                year(2026, "AUDITED", "revenue", "lots"), year(1999, "AUDITED", "revenue", 1),
                year(2026, "GUESSED", "revenue", 1), longSource)) {
            send(HttpMethod.POST, a.companyId, "/financials", a.agent, bad, 400);
        }
        assertThat(send(HttpMethod.GET, a.companyId, "/financials", a.agent, null, 200)).isEmpty();
    }

    @Test
    void figuresFollowTheCustomersAccess() throws Exception {
        Map<String, Object> body = year(2026, "AUDITED", "revenue", 1);
        String path = "/financials/" + send(HttpMethod.POST, a.companyId, "/financials", a.agent, body, 201)
                .get(0).get("id").asText();
        for (User outsider : List.of(other, b.admin, b.agent)) {
            send(HttpMethod.GET, a.companyId, "/financials", outsider, null, 404);
            send(HttpMethod.POST, a.companyId, "/financials", outsider, body, 404);
            send(HttpMethod.PUT, a.companyId, path, outsider, body, 404);
            send(HttpMethod.DELETE, a.companyId, path, outsider, null, 404);
            send(HttpMethod.PUT, a.companyId, "/business-type", outsider, type("trader"),
                    outsider == other ? 403 : 404);
        }
        send(HttpMethod.DELETE, b.companyId, path, b.admin, null, 404);

        jdbc.update("UPDATE deals SET assigned_to = NULL WHERE id = ?", a.dealId);
        assertThat(send(HttpMethod.GET, a.companyId, "/financials", other, null, 200)).hasSize(1);
        send(HttpMethod.POST, a.companyId, "/financials", other, year(2025, "AUDITED", "revenue", 1), 403);
        send(HttpMethod.PUT, a.companyId, path, other, body, 403);
        send(HttpMethod.DELETE, a.companyId, path, other, null, 403);
    }

    @Test
    void businessTypeIsChosenKeptAndCleared() throws Exception {
        assertThat(send(HttpMethod.GET, a.companyId, "", a.agent, null, 200).get("businessType").isNull()).isTrue();
        send(HttpMethod.PUT, a.companyId, "/business-type", a.agent, type("spaceship"), 400);
        assertThat(send(HttpMethod.PUT, a.companyId, "/business-type", a.agent, type("mfg_food"), 200)
                .get("businessType").asText()).isEqualTo("mfg_food");
        // Editing the other details leaves it alone.
        assertThat(send(HttpMethod.PUT, a.companyId, "", a.agent,
                Map.of("name", "FinA Foods", "entityType", "PRIVATE_LIMITED_COMPANY"), 200)
                .get("businessType").asText()).isEqualTo("mfg_food");
        assertThat(send(HttpMethod.PUT, a.companyId, "/business-type", a.agent, type(null), 200)
                .get("businessType").isNull()).isTrue();
    }

    @Test
    void mergeKeepsTheBetterYearAndLosesNeither() throws Exception {
        UUID second = companyService.createCompany(new CompanyRequest("FinA Mills",
                EntityType.PRIVATE_LIMITED_COMPANY, null, null), a.orgId(), a.admin.getId()).id();
        send(HttpMethod.PUT, second, "/business-type", a.admin, type("mfg_textile"), 200);
        send(HttpMethod.POST, a.companyId, "/financials", a.admin, year(2024, "AUDITED", "revenue", 1), 201);
        send(HttpMethod.POST, a.companyId, "/financials", a.admin, year(2025, "PROVISIONAL", "revenue", 2), 201);
        send(HttpMethod.POST, a.companyId, "/financials", a.admin, year(2026, "AUDITED", "revenue", 3), 201);
        send(HttpMethod.POST, second, "/financials", a.admin, year(2023, "PROJECTED", "revenue", 10), 201);
        send(HttpMethod.POST, second, "/financials", a.admin, year(2024, "FILED", "revenue", 11), 201);
        send(HttpMethod.POST, second, "/financials", a.admin, year(2025, "AUDITED", "revenue", 12), 201);
        send(HttpMethod.POST, second, "/financials", a.admin, year(2026, "AUDITED", "revenue", 13), 201);

        JsonNode kept = send(HttpMethod.POST, a.companyId, "/merge", a.admin, Map.of("sourceId", second), 200);

        assertThat(kept.get("businessType").asText()).isEqualTo("mfg_textile");
        JsonNode years = send(HttpMethod.GET, a.companyId, "/financials", a.admin, null, 200);
        assertThat(years.findValues("revenue").stream().map(JsonNode::asInt)).containsExactly(10, 1, 12, 3);
        assertThat(jdbc.queryForList("SELECT (figures->>'revenue')::numeric::int FROM financial_years "
                + "WHERE company_id = ? ORDER BY year, 1", Integer.class, second)).containsExactly(11, 2, 13);
    }
}
