package com.finotero.domain.qa;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finotero.domain.dto.companynote.CompanyNoteRequest;
import com.finotero.domain.entity.User;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.service.CompanyNoteService;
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
class CompanyNoteQaTest extends QaTestBase {

    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private CompanyNoteService noteService;

    private Tenant a;
    private Tenant b;
    /** In the same organisation as a, with no deal of their own. */
    private User other;

    @BeforeEach
    void seed() {
        a = tenant("NoteA");
        b = tenant("NoteB");
        other = user(a.org, UserRole.AGENT, "NoteA-other", "agent-password");
    }

    @AfterEach
    void cleanUp() {
        Purge.organisation(jdbc, a.orgId());
        Purge.organisation(jdbc, b.orgId());
    }

    private JsonNode send(HttpMethod method, String path, User as, Object body, int expected) throws Exception {
        MockHttpServletRequestBuilder req = request(method, "/api/v1/companies/" + a.companyId + "/notes" + path)
                .header("Authorization", bearer(as));
        if (body != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        }
        String json = mockMvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse()
                .getContentAsString();
        return objectMapper.readTree(json).get("data");
    }

    private JsonNode notes(User as) throws Exception {
        return send(HttpMethod.GET, "", as, null, 200);
    }

    /** Adds a note and returns its id. */
    private String add(User as, String text, boolean pinned) throws Exception {
        for (JsonNode n : send(HttpMethod.POST, "", as, Map.of("text", text, "pinned", pinned), 201)) {
            if (n.get("text").asText().equals(text)) {
                return n.get("id").asText();
            }
        }
        throw new AssertionError("The new note is not in the list");
    }

    private static List<String> texts(JsonNode notes) {
        List<String> out = new ArrayList<>();
        notes.forEach(n -> out.add((n.get("pinned").asBoolean() ? "*" : "") + n.get("text").asText()));
        return out;
    }

    private void assignDealTo(User agent) {
        jdbc.update("UPDATE deals SET assigned_to = ? WHERE id = ?", agent == null ? null : agent.getId(), a.dealId);
    }

    @Test
    void notesAreSharedWithPinnedFirstThenNewest() throws Exception {
        add(a.admin, "one", true);
        add(a.agent, "two", false);
        add(a.admin, "three", false);

        assertThat(texts(notes(a.agent))).containsExactly("*one", "three", "two");
        assertThat(notes(a.admin).get(2).get("authorName").asText()).isEqualTo("NoteA-agent");
    }

    @Test
    void aThirdPinReplacesTheOnePinnedLongestAgo() throws Exception {
        String one = add(a.agent, "one", false);
        String two = add(a.agent, "two", true);
        // Older note, but pinned after "two".
        send(HttpMethod.PUT, "/" + one + "/pin", a.agent, null, 200);
        // Pinning again must not make it newer or drop anything.
        send(HttpMethod.PUT, "/" + two + "/pin", a.agent, null, 200);
        assertThat(texts(notes(a.agent))).containsExactly("*two", "*one");

        String three = add(a.agent, "three", true);
        assertThat(texts(notes(a.agent))).containsExactly("*three", "*one", "two");

        assertThat(texts(send(HttpMethod.PUT, "/" + two + "/pin", a.agent, null, 200)))
                .containsExactly("*three", "*two", "one");
        assertThat(texts(send(HttpMethod.DELETE, "/" + three + "/pin", a.agent, null, 200)))
                .containsExactly("*two", "three", "one");
    }

    @Test
    void pinningAtTheSameTimeNeverLeavesMoreThanTwo() throws Exception {
        List<Callable<Object>> jobs = new ArrayList<>();
        for (int i = 0; i < 8; i++) {
            CompanyNoteRequest note = new CompanyNoteRequest("note " + i, true);
            jobs.add(() -> noteService.addNote(a.companyId, note, a.orgId(), a.admin.getId(), true));
        }
        ExecutorService pool = Executors.newFixedThreadPool(8);
        try {
            for (Future<Object> f : pool.invokeAll(jobs)) {
                f.get();
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(texts(notes(a.admin))).hasSize(8).filteredOn(t -> t.startsWith("*")).hasSize(2);
    }

    @Test
    void onlyTheAuthorOrAnAdminDeletes() throws Exception {
        String byAdmin = add(a.admin, "by admin", false);
        String byAgent = add(a.agent, "by agent", false);

        JsonNode seen = notes(a.agent);
        assertThat(seen.get(0).get("canDelete").asBoolean()).isTrue();
        assertThat(seen.get(1).get("canDelete").asBoolean()).isFalse();
        assertThat(notes(a.admin)).allMatch(n -> n.get("canDelete").asBoolean());

        send(HttpMethod.DELETE, "/" + byAdmin, a.agent, null, 403);
        assertThat(texts(send(HttpMethod.DELETE, "/" + byAgent, a.agent, null, 200))).containsExactly("by admin");
        send(HttpMethod.DELETE, "/" + byAgent, a.agent, null, 404);
        send(HttpMethod.PUT, "/" + byAgent + "/pin", a.agent, null, 404);

        String second = add(a.agent, "second", false);
        assertThat(texts(send(HttpMethod.DELETE, "/" + second, a.admin, null, 200))).containsExactly("by admin");
        assertThat(jdbc.queryForObject("SELECT count(*) FROM company_notes WHERE company_id = ?", Integer.class,
                a.companyId)).isEqualTo(3);
    }

    @Test
    void anUnassignedDealLetsAgentsReadButNotChange() throws Exception {
        String id = add(a.agent, "mine", false);
        assignDealTo(null);

        assertThat(texts(notes(other))).containsExactly("mine");
        // The author can no longer edit the customer, so they cannot delete their own note either.
        assertThat(notes(a.agent).get(0).get("canDelete").asBoolean()).isFalse();
        for (User agent : List.of(a.agent, other)) {
            send(HttpMethod.POST, "", agent, Map.of("text", "no"), 403);
            send(HttpMethod.PUT, "/" + id + "/pin", agent, null, 403);
            send(HttpMethod.DELETE, "/" + id + "/pin", agent, null, 403);
            send(HttpMethod.DELETE, "/" + id, agent, null, 403);
        }
        assertThat(texts(notes(a.admin))).containsExactly("mine");
    }

    @Test
    void customersYouCannotSeeAreNotFound() throws Exception {
        String id = add(a.admin, "private", false);
        for (User outsider : List.of(other, b.admin, b.agent)) {
            send(HttpMethod.GET, "", outsider, null, 404);
            send(HttpMethod.POST, "", outsider, Map.of("text", "no"), 404);
            send(HttpMethod.PUT, "/" + id + "/pin", outsider, null, 404);
            send(HttpMethod.DELETE, "/" + id, outsider, null, 404);
        }
        assertThat(texts(notes(a.admin))).containsExactly("private");

        companyService.softDeleteCompany(a.companyId, a.orgId(), a.admin.getId());
        send(HttpMethod.GET, "", a.admin, null, 404);
    }

    @Test
    void aNoteIsOnlyReachedThroughItsOwnCustomer() throws Exception {
        String id = add(a.admin, "here", false);
        mockMvc.perform(request(HttpMethod.DELETE, "/api/v1/companies/" + b.companyId + "/notes/" + id)
                .header("Authorization", bearer(b.admin))).andExpect(status().isNotFound());
        assertThat(texts(notes(a.admin))).containsExactly("here");
    }

    @Test
    void textIsTrimmedAndChecked() throws Exception {
        send(HttpMethod.POST, "", a.admin, Map.of(), 400);
        send(HttpMethod.POST, "", a.admin, Map.of("text", "  \n "), 400);
        send(HttpMethod.POST, "", a.admin, Map.of("text", "\u2003"), 400);
        send(HttpMethod.POST, "", a.admin, Map.of("text", "x".repeat(1501)), 400);
        send(HttpMethod.POST, "", a.admin, Map.of("text", "x".repeat(1500)), 201);
        assertThat(texts(send(HttpMethod.POST, "", a.admin, Map.of("text", " line one\nline two \n"), 201)))
                .contains("line one\nline two");
    }
}
