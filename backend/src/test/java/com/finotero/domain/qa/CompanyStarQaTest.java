package com.finotero.domain.qa;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finotero.domain.dto.company.CompanyRequest;
import com.finotero.domain.enums.EntityType;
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

import java.util.ArrayList;
import java.util.List;
import java.util.UUID;
import java.util.stream.Collectors;
import java.util.stream.Stream;

import static org.assertj.core.api.Assertions.assertThat;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class CompanyStarQaTest extends QaTestBase {

    private static final String URL = "/api/v1/company-stars";

    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;

    private Tenant a;
    private Tenant b;
    /** Created by the admin with no deal, so the agent cannot see them. */
    private UUID second;
    private UUID third;

    @BeforeEach
    void seed() {
        a = tenant("StarA");
        b = tenant("StarB");
        second = company("Second");
        third = company("Third");
    }

    @AfterEach
    void cleanUp() {
        Purge.organisation(jdbc, a.orgId());
        Purge.organisation(jdbc, b.orgId());
    }

    private UUID company(String name) {
        return companyService.createCompany(new CompanyRequest(name, EntityType.PRIVATE_LIMITED_COMPANY, null, null),
                a.orgId(), a.admin.getId()).id();
    }

    private String send(HttpMethod method, String path, User as, String body, int expected) throws Exception {
        MockHttpServletRequestBuilder req = request(method, URL + path).header("Authorization", bearer(as));
        if (body != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        return mockMvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse().getContentAsString();
    }

    private List<UUID> call(HttpMethod method, String path, User as, String body) throws Exception {
        List<UUID> ids = new ArrayList<>();
        for (JsonNode id : objectMapper.readTree(send(method, path, as, body, 200)).get("data")) {
            ids.add(UUID.fromString(id.asText()));
        }
        return ids;
    }

    private List<UUID> stars(User as) throws Exception {
        return call(HttpMethod.GET, "", as, null);
    }

    private List<UUID> star(User as, UUID id) throws Exception {
        return call(HttpMethod.PUT, "/" + id, as, null);
    }

    private static String order(UUID... ids) {
        return Stream.of(ids).map(id -> "\"" + id + "\"").collect(Collectors.joining(",", "{\"companyIds\":[", "]}"));
    }

    @Test
    void newStarsGoToTheEndAndRepeatsChangeNothing() throws Exception {
        star(a.admin, second);
        star(a.admin, a.companyId);
        assertThat(star(a.admin, second)).containsExactly(second, a.companyId);

        call(HttpMethod.DELETE, "/" + second, a.admin, null);
        assertThat(call(HttpMethod.DELETE, "/" + second, a.admin, null)).containsExactly(a.companyId);
        assertThat(star(a.admin, second)).containsExactly(a.companyId, second);
    }

    @Test
    void eachPersonHasTheirOwnStars() throws Exception {
        star(a.admin, a.companyId);
        assertThat(stars(a.agent)).isEmpty();

        star(a.agent, a.companyId);
        call(HttpMethod.DELETE, "/" + a.companyId, a.admin, null);
        assertThat(stars(a.admin)).isEmpty();
        assertThat(stars(a.agent)).containsExactly(a.companyId);
    }

    @Test
    void orderStarsNewOnesAndKeepsTheOnesLeftOutAtTheEnd() throws Exception {
        star(a.admin, a.companyId);
        star(a.admin, second);

        assertThat(call(HttpMethod.PUT, "/order", a.admin, order(third, second, third)))
                .containsExactly(third, second, a.companyId);
        assertThat(stars(a.admin)).containsExactly(third, second, a.companyId);
    }

    @Test
    void customersYouCannotSeeAreNotFoundAndNothingIsSaved() throws Exception {
        send(HttpMethod.PUT, "/" + second, a.agent, null, 404);
        send(HttpMethod.PUT, "/order", a.agent, order(a.companyId, second), 404);
        assertThat(stars(a.agent)).isEmpty();

        send(HttpMethod.PUT, "/" + a.companyId, b.admin, null, 404);
        send(HttpMethod.PUT, "/order", b.admin, order(b.companyId, a.companyId), 404);
        assertThat(stars(b.admin)).isEmpty();
    }

    @Test
    void aStarIsHiddenWhileTheCustomerIsOutOfSightAndComesBack() throws Exception {
        star(a.agent, a.companyId);
        jdbc.update("UPDATE deals SET assigned_to = ? WHERE id = ?", a.admin.getId(), a.dealId);
        assertThat(stars(a.agent)).isEmpty();

        // Saving an order meanwhile must not drop it.
        call(HttpMethod.PUT, "/order", a.agent, order());
        jdbc.update("UPDATE deals SET assigned_to = ? WHERE id = ?", a.agent.getId(), a.dealId);
        assertThat(stars(a.agent)).containsExactly(a.companyId);
    }

    @Test
    void deletedCustomersDropOut() throws Exception {
        star(a.admin, second);
        star(a.admin, third);
        companyService.softDeleteCompany(second, a.orgId(), a.admin.getId());

        assertThat(stars(a.admin)).containsExactly(third);
        send(HttpMethod.PUT, "/" + second, a.admin, null, 404);
    }

    @Test
    void badOrderRequestsAreRefused() throws Exception {
        send(HttpMethod.PUT, "/order", a.admin, "{}", 400);
        send(HttpMethod.PUT, "/order", a.admin, "{\"companyIds\":[null]}", 400);
    }
}
