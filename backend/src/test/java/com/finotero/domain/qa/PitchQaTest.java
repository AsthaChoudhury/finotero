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
class PitchQaTest extends QaTestBase {

    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;

    private Tenant a;
    private Tenant b;
    /** In the same organisation as a, with no deal of their own. */
    private User other;

    @BeforeEach
    void seed() {
        a = tenant("PitchA");
        b = tenant("PitchB");
        other = user(a.org, UserRole.AGENT, "PitchA-other", "agent-password");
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

    /** Nothing chosen, with the given fields set. */
    private static Map<String, Object> highlights(long version, Object... fields) {
        Map<String, Object> h = new HashMap<>(Map.of("seen", List.of(), "facts", Map.of(), "others", List.of(),
                "sections", List.of(), "contacts", List.of(), "version", version));
        for (int i = 0; i < fields.length; i += 2) {
            h.put((String) fields[i], fields[i + 1]);
        }
        return h;
    }

    private static Map<String, Object> ask(UUID deal, UUID application, Object amount) {
        Map<String, Object> m = new HashMap<>(Map.of("dealId", deal, "upTo", true, "product", "  WCDL / TL "));
        m.put("applicationId", application);
        m.put("amount", amount);
        return m;
    }

    @Test
    void highlightsAreSavedWholeAndNeverOverwriteSomeoneElses() throws Exception {
        JsonNode empty = send(HttpMethod.GET, a.companyId, "/pitch", a.agent, null, 200);
        assertThat(empty.get("highlights").get("picks").isNull()).isTrue();
        assertThat(empty.get("highlights").get("version").asInt()).isZero();
        assertThat(empty.get("asks")).isEmpty();

        Map<String, Object> first = highlights(0, "picks", List.of(Map.of("key", "rev", "top", true)),
                "seen", List.of("rev", "pat"), "facts", Map.of("equity", Map.of("text", "₹12 Cr raised", "big", "₹12 Cr")),
                "others", List.of(Map.of("id", "o1", "label", "Awards", "text", "Best SME")),
                "sections", List.of(Map.of("title", "Why now", "lines", "One\nTwo")),
                "contacts", List.of(Map.of("name", "Asha", "phone", "99")));
        JsonNode saved = send(HttpMethod.PUT, a.companyId, "/pitch/highlights", a.agent, first, 200).get("highlights");
        assertThat(saved.get("version").asInt()).isEqualTo(1);
        assertThat(saved.get("picks").get(0).get("top").asBoolean()).isTrue();
        assertThat(saved.get("facts").get("equity").get("text").asText()).isEqualTo("₹12 Cr raised");
        assertThat(saved.get("sections").get(0).get("lines").asText()).isEqualTo("One\nTwo");

        send(HttpMethod.PUT, a.companyId, "/pitch/highlights", a.admin, first, 409);
        send(HttpMethod.PUT, a.companyId, "/pitch/highlights", a.admin, highlights(1, "picks", List.of()), 200);
        saved = send(HttpMethod.GET, a.companyId, "/pitch", a.agent, null, 200).get("highlights");
        assertThat(saved.get("picks")).isEmpty();
        assertThat(saved.get("facts")).isEmpty();
        assertThat(saved.get("version").asInt()).isEqualTo(2);
    }

    @Test
    void badHighlightsAreRefused() throws Exception {
        Map<String, Object> contact = Map.of("name", "Asha");
        for (Map<String, Object> bad : List.of(
                highlights(0, "picks", List.of(Map.of("key", "<b>", "top", true))),
                highlights(0, "facts", Map.of("madeUp", Map.of("text", "x"))),
                highlights(0, "facts", Map.of("equity", Map.of("text", " "))),
                highlights(0, "facts", Map.of("equity", Map.of("text", "x".repeat(241)))),
                highlights(0, "others", List.of(Map.of("id", "o1"))),
                highlights(0, "sections", List.of(Map.of("title", "", "lines", "x"))),
                highlights(0, "contacts", List.of(contact, contact, contact, contact)),
                highlights(0, "seen", null), highlights(0, "version", null))) {
            send(HttpMethod.PUT, a.companyId, "/pitch/highlights", a.agent, bad, 400);
        }
    }

    @Test
    void askIsKeptForTheDealAndForEachLender() throws Exception {
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", a.agent, ask(a.dealId, null, 8), 200);
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", a.agent, ask(a.dealId, a.applicationId, 7.5), 200);
        JsonNode asks = send(HttpMethod.PUT, a.companyId, "/pitch/ask", a.agent, ask(a.dealId, null, 9.1234), 200)
                .get("asks");
        assertThat(asks).hasSize(2);
        for (JsonNode x : asks) {
            assertThat(x.get("product").asText()).isEqualTo("WCDL / TL");
            assertThat(x.get("amount").decimalValue())
                    .isEqualByComparingTo(x.get("applicationId").isNull() ? "9.1234" : "7.5");
        }
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", a.agent, ask(a.dealId, null, null), 200);
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", a.agent, ask(a.dealId, null, 0), 400);
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", a.agent, ask(a.dealId, null, 1.23456), 400);
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", a.agent, ask(b.dealId, null, 1), 404);
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", a.agent, ask(a.dealId, b.applicationId, 1), 404);
    }

    @Test
    void pitchFollowsTheCustomersAndTheDealsAccess() throws Exception {
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", a.agent, ask(a.dealId, null, 8), 200);
        for (User outsider : List.of(other, b.admin, b.agent)) {
            send(HttpMethod.GET, a.companyId, "/pitch", outsider, null, 404);
            send(HttpMethod.PUT, a.companyId, "/pitch/highlights", outsider, highlights(0), 404);
            send(HttpMethod.PUT, a.companyId, "/pitch/ask", outsider, ask(a.dealId, null, 1), 404);
        }

        // A second deal gives the other agent the customer, but not the first deal or its ask.
        UUID second = dealService.createDeal(dealRequest(a.companyId, other.getId()), a.orgId(), a.admin.getId(),
                true).id();
        assertThat(send(HttpMethod.GET, a.companyId, "/pitch", other, null, 200).get("asks")).isEmpty();
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", other, ask(a.dealId, null, 1), 404);
        assertThat(send(HttpMethod.PUT, a.companyId, "/pitch/ask", other, ask(second, null, 2), 200).get("asks"))
                .hasSize(1);
        assertThat(send(HttpMethod.GET, a.companyId, "/pitch", a.admin, null, 200).get("asks")).hasSize(2);

        jdbc.update("UPDATE deals SET assigned_to = NULL WHERE id = ?", second);
        jdbc.update("UPDATE deals SET assigned_to = NULL WHERE id = ?", a.dealId);
        assertThat(send(HttpMethod.GET, a.companyId, "/pitch", other, null, 200).get("asks")).hasSize(2);
        send(HttpMethod.PUT, a.companyId, "/pitch/highlights", other, highlights(0), 403);
        send(HttpMethod.PUT, a.companyId, "/pitch/ask", other, ask(second, null, 1), 403);
    }

    @Test
    void mergeAddsWhatTheKeptCustomerLacks() throws Exception {
        UUID second = companyService.createCompany(new CompanyRequest("PitchA Mills",
                EntityType.PRIVATE_LIMITED_COMPANY, null, null), a.orgId(), a.admin.getId()).id();
        UUID third = companyService.createCompany(new CompanyRequest("PitchA Looms",
                EntityType.PRIVATE_LIMITED_COMPANY, null, null), a.orgId(), a.admin.getId()).id();
        send(HttpMethod.PUT, second, "/pitch/highlights", a.admin, highlights(0, "picks",
                List.of(Map.of("key", "pat", "top", false)), "facts", Map.of("equity", Map.of("text", "theirs"),
                        "scale", Map.of("text", "3 plants")), "sections", List.of(Map.of("title", "B", "lines", "b"))), 200);
        UUID deal = dealService.createDeal(dealRequest(second, a.agent.getId()), a.orgId(), a.admin.getId(), true).id();
        send(HttpMethod.PUT, second, "/pitch/ask", a.admin, ask(deal, null, 5), 200);

        // The first merge moves the record over; the second adds to it.
        send(HttpMethod.POST, third, "/merge", a.admin, Map.of("sourceId", second), 200);
        JsonNode moved = send(HttpMethod.GET, third, "/pitch", a.admin, null, 200);
        assertThat(moved.get("highlights").get("picks").get(0).get("key").asText()).isEqualTo("pat");
        assertThat(moved.get("asks")).hasSize(1);

        send(HttpMethod.PUT, a.companyId, "/pitch/highlights", a.admin, highlights(0, "picks",
                List.of(Map.of("key", "rev", "top", true)), "facts", Map.of("equity", Map.of("text", "ours")),
                "sections", List.of(Map.of("title", "A", "lines", "a"))), 200);
        send(HttpMethod.POST, a.companyId, "/merge", a.admin, Map.of("sourceId", third), 200);
        JsonNode kept = send(HttpMethod.GET, a.companyId, "/pitch", a.admin, null, 200).get("highlights");
        assertThat(kept.get("picks").findValuesAsText("key")).containsExactly("rev");
        assertThat(kept.get("facts").get("equity").get("text").asText()).isEqualTo("ours");
        assertThat(kept.get("facts").get("scale").get("text").asText()).isEqualTo("3 plants");
        assertThat(kept.get("sections").findValuesAsText("title")).containsExactly("A", "B");
        assertThat(kept.get("version").asInt()).isEqualTo(2);
    }
}
