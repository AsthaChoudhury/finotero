package com.finotero.domain.qa;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finotero.domain.entity.LenderAlias;
import com.finotero.domain.entity.User;
import com.finotero.domain.repository.LenderAliasRepository;
import com.finotero.domain.repository.LenderRepository;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.autoconfigure.web.servlet.AutoConfigureMockMvc;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.dao.DataIntegrityViolationException;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.test.web.servlet.request.MockHttpServletRequestBuilder;

import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.request;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.status;

@SpringBootTest
@AutoConfigureMockMvc
class LenderPlanQaTest extends QaTestBase {

    private static final String URL = "/api/v1/lender-plans";

    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private LenderRepository lenderRepository;
    @Autowired private LenderAliasRepository lenderAliasRepository;

    private Tenant a;
    private Tenant b;

    @BeforeEach
    void seed() {
        a = tenant("PlanA");
        b = tenant("PlanB");
    }

    @AfterEach
    void cleanUp() {
        Purge.organisation(jdbc, a.orgId());
        Purge.organisation(jdbc, b.orgId());
    }

    private JsonNode call(HttpMethod method, String path, User as, String body, int expected) throws Exception {
        MockHttpServletRequestBuilder req = request(method, URL + path).header("Authorization", bearer(as));
        if (body != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(body);
        }
        String json = mockMvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse()
                .getContentAsString();
        return objectMapper.readTree(json).get("data");
    }

    private JsonNode plans(User as) throws Exception {
        return call(HttpMethod.GET, "", as, null, 200);
    }

    private static String plan(UUID lenderId, String kind, String note) {
        return "{\"lenderId\":\"" + lenderId + "\",\"kind\":\"" + kind + "\",\"dueOn\":\"2027-01-15\",\"note\":\""
                + note + "\"}";
    }

    @Test
    void agentsReadPlansButCannotChangeThem() throws Exception {
        String id = call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "later", "Ask about LAP"), 201)
                .get("id").asText();

        assertThat(plans(a.agent)).hasSize(1);
        call(HttpMethod.POST, "", a.agent, plan(a.lenderId, "target", ""), 403);
        call(HttpMethod.PUT, "/" + id, a.agent, "{}", 403);
        call(HttpMethod.DELETE, "/" + id, a.agent, null, 403);
        call(HttpMethod.POST, "/import", a.agent, "{\"plans\":[]}", 403);
        assertThat(plans(a.admin).get(0).get("note").asText()).isEqualTo("Ask about LAP");
    }

    @Test
    void organisationsNeverSeeOrTouchEachOthersPlans() throws Exception {
        String id = call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "later", "Private"), 201).get("id").asText();

        assertThat(plans(b.admin)).isEmpty();
        call(HttpMethod.PUT, "/" + id, b.admin, "{}", 404);
        call(HttpMethod.DELETE, "/" + id, b.admin, null, 404);
        call(HttpMethod.POST, "", b.admin, plan(a.lenderId, "later", ""), 404);
        JsonNode result = call(HttpMethod.POST, "/import", b.admin,
                "{\"plans\":[{\"lenderName\":\"PlanA Bank\",\"kind\":\"later\"}]}", 200);
        assertThat(result.get("unmatched").get(0).asText()).isEqualTo("PlanA Bank");
        assertThat(plans(a.admin)).hasSize(1);
    }

    @Test
    void addingAgainUpdatesTheOpenPlan_andFinishedOnesStayAsHistory() throws Exception {
        String id = call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "target", "First"), 201).get("id").asText();
        call(HttpMethod.PUT, "/" + id, a.admin,
                "{\"note\":\"First\",\"type\":\"bank\",\"status\":\"talks\"}", 200);
        JsonNode again = call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "target", "Second"), 201);
        assertThat(again.get("id").asText()).isEqualTo(id);
        assertThat(again.get("note").asText()).isEqualTo("Second");
        assertThat(again.get("type").asText()).isEqualTo("bank");
        assertThat(again.get("status").asText()).isEqualTo("talks");

        call(HttpMethod.PUT, "/" + id, a.admin, "{\"doneOn\":\"2027-01-10\"}", 200);
        String next = call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "target", "Third"), 201).get("id").asText();
        assertThat(next).isNotEqualTo(id);
        assertThat(plans(a.admin)).hasSize(2);

        // Reopening the finished one would make two open plans.
        call(HttpMethod.PUT, "/" + id, a.admin, "{}", 409);
    }

    @Test
    void theDatabaseItselfRefusesASecondOpenPlan() {
        String insert = "INSERT INTO lender_plans (organization_id, lender_id, kind, created_by) VALUES (?, ?, 'later', ?)";
        jdbc.update(insert, a.orgId(), a.lenderId, a.admin.getId());
        assertThatThrownBy(() -> jdbc.update(insert, a.orgId(), a.lenderId, a.admin.getId()))
                .isInstanceOf(DataIntegrityViolationException.class);
    }

    @Test
    void removedPlansAndPlansOfDeletedLendersAreHidden() throws Exception {
        String id = call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "later", ""), 201).get("id").asText();
        call(HttpMethod.DELETE, "/" + id, a.admin, null, 200);
        assertThat(plans(a.admin)).isEmpty();
        call(HttpMethod.DELETE, "/" + id, a.admin, null, 404);

        String second = call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "later", ""), 201).get("id").asText();
        lenderService.softDeleteLender(a.lenderId, a.orgId(), a.admin.getId());
        assertThat(plans(a.admin)).isEmpty();
        call(HttpMethod.PUT, "/" + second, a.admin, "{}", 404);
    }

    @Test
    void badValuesAreRefused() throws Exception {
        call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "someday", ""), 400);
        call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "later", "x".repeat(201)), 400);
        String id = call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "target", ""), 201).get("id").asText();
        call(HttpMethod.PUT, "/" + id, a.admin, "{\"type\":\"casino\"}", 400);
        call(HttpMethod.PUT, "/" + id, a.admin, "{\"status\":\"maybe\"}", 400);
        call(HttpMethod.POST, "/import", a.admin, "{\"plans\":[{\"lenderName\":\" \",\"kind\":\"later\"}]}", 400);
        call(HttpMethod.POST, "/import", a.admin, "{}", 400);
    }

    @Test
    void importMatchesNamesAndAliases_keepsServerPlans_andCanBeRepeated() throws Exception {
        LenderAlias alias = new LenderAlias();
        alias.setOrganization(a.org);
        alias.setLender(lenderRepository.findById(a.lenderId).orElseThrow());
        alias.setAlias("PAB");
        alias.setCreatedBy(a.admin);
        lenderAliasRepository.save(alias);
        call(HttpMethod.POST, "", a.admin, plan(a.lenderId, "later", "From the server"), 201);

        String body = """
                {"plans":[
                  {"lenderName":"planA  BANK","kind":"later","note":"From the browser"},
                  {"lenderName":"pab","kind":"target","type":"nbfc","status":"reached","addedOn":"2026-11-02"},
                  {"lenderName":"PlanA Bank","kind":"later","doneOn":"2026-12-01"},
                  {"lenderName":"Nobody Finance","kind":"later"},
                  {"lenderName":"Nobody Finance","kind":"target"}
                ]}""";
        JsonNode first = call(HttpMethod.POST, "/import", a.admin, body, 200);
        assertThat(first.get("imported").asInt()).isEqualTo(2);
        assertThat(first.get("alreadyThere").asInt()).isEqualTo(1);
        assertThat(first.get("unmatched")).hasSize(1);

        JsonNode second = call(HttpMethod.POST, "/import", a.admin, body, 200);
        assertThat(second.get("imported").asInt()).isZero();
        assertThat(second.get("alreadyThere").asInt()).isEqualTo(3);

        JsonNode all = plans(a.admin);
        assertThat(all).hasSize(3);
        for (JsonNode p : all) {
            if (p.get("kind").asText().equals("later") && p.get("doneOn").isNull()) {
                assertThat(p.get("note").asText()).isEqualTo("From the server");
            }
            if (p.get("kind").asText().equals("target")) {
                assertThat(p.get("type").asText()).isEqualTo("nbfc");
                assertThat(java.time.OffsetDateTime.parse(p.get("createdAt").asText()).toInstant())
                        .isEqualTo(java.time.Instant.parse("2026-11-01T18:30:00Z"));
            }
        }
        assertThat(lenderRepository.findAllByOrganizationId(a.orgId())).hasSize(1);
    }
}
