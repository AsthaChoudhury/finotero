package com.finotero.domain.qa;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finotero.domain.entity.User;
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

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class InvestorQaTest extends QaTestBase {

    private static final String INVESTORS = "/api/v1/investors";

    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;

    private Tenant a;
    private Tenant b;

    @BeforeEach
    void seed() {
        a = tenant("InvA");
        b = tenant("InvB");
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

    private static Map<String, Object> investor() {
        return map("name", "Peak Fund", "kind", "DEBT_FUND", "ticketMin", 5, "ticketMax", 40.25,
                "industries", List.of("mfg", "fmcg"), "stages", "Growth", "notes", null);
    }

    private static Map<String, Object> with(Map<String, Object> base, String key, Object value) {
        Map<String, Object> m = new HashMap<>(base);
        m.put(key, value);
        return m;
    }

    @Test
    void investorsAreAddedChangedAndRemoved() throws Exception {
        Map<String, Object> body = with(with(investor(), "name", "  Peak   Fund "), "industries",
                List.of("mfg", "fmcg", "mfg"));
        JsonNode saved = send(HttpMethod.POST, INVESTORS, a.admin, body, 201);
        assertThat(saved.get("name").asText()).isEqualTo("Peak Fund");
        assertThat(saved.get("ticketMax").decimalValue()).isEqualByComparingTo("40.25");
        assertThat(saved.get("industries")).hasSize(2);
        assertThat(saved.get("version").asInt()).isEqualTo(1);
        send(HttpMethod.POST, INVESTORS, a.admin, with(body, "name", "PEAK FUND"), 409);

        // Everything but the name and kind may be left empty.
        String path = INVESTORS + "/" + saved.get("id").asText();
        Map<String, Object> change = map("name", "Peak Fund", "kind", "EQUITY", "industries", List.of(), "version", 1);
        JsonNode changed = send(HttpMethod.PUT, path, a.admin, change, 200);
        assertThat(changed.get("version").asInt()).isEqualTo(2);
        assertThat(changed.get("ticketMin").isNull()).isTrue();
        send(HttpMethod.PUT, path, a.admin, change, 409);
        send(HttpMethod.PUT, path, a.admin, with(change, "version", null), 409);

        send(HttpMethod.DELETE, path, a.admin, null, 200);
        send(HttpMethod.DELETE, path, a.admin, null, 404);
        assertThat(send(HttpMethod.GET, INVESTORS, a.admin, null, 200)).isEmpty();
        assertThat(jdbc.queryForObject("SELECT count(*) FROM investors WHERE organization_id = ?", Integer.class,
                a.orgId())).isEqualTo(1);
        send(HttpMethod.POST, INVESTORS, a.admin, body, 201);
    }

    @Test
    void valuesAreChecked() throws Exception {
        for (Map<String, Object> bad : List.of(with(investor(), "name", " "), with(investor(), "name", "x".repeat(81)),
                with(investor(), "kind", "BANK"), with(investor(), "ticketMin", -1), with(investor(), "ticketMax", 0),
                with(investor(), "ticketMin", 41), with(investor(), "ticketMax", 1e9),
                with(investor(), "industries", List.of("spaceships")), with(investor(), "industries", null),
                with(investor(), "notes", "x".repeat(301)))) {
            send(HttpMethod.POST, INVESTORS, a.admin, bad, 400);
        }
        assertThat(send(HttpMethod.GET, INVESTORS, a.admin, null, 200)).isEmpty();
    }

    @Test
    void everyoneReadsAndOnlyTheirAdminsChange() throws Exception {
        String path = INVESTORS + "/" + send(HttpMethod.POST, INVESTORS, a.admin, investor(), 201).get("id").asText();
        assertThat(send(HttpMethod.GET, INVESTORS, a.agent, null, 200)).hasSize(1);
        assertThat(send(HttpMethod.GET, INVESTORS, b.admin, null, 200)).isEmpty();
        send(HttpMethod.POST, INVESTORS, a.agent, investor(), 403);
        send(HttpMethod.PUT, path, a.agent, with(investor(), "version", 1), 403);
        send(HttpMethod.DELETE, path, a.agent, null, 403);
        send(HttpMethod.PUT, path, b.admin, with(investor(), "version", 1), 404);
        send(HttpMethod.DELETE, path, b.admin, null, 404);
    }
}
