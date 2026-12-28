package com.finotero.domain.qa;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.finotero.domain.dto.company.CompanyRequest;
import com.finotero.domain.dto.importing.ImportBatchResponse;
import com.finotero.domain.dto.importing.ImportRowResponse;
import com.finotero.domain.entity.User;
import com.finotero.domain.enums.EntityType;
import com.finotero.domain.enums.ImportRowStatus;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.service.ImportService;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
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

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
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
class CompanyNamesAndProspectsQaTest extends QaTestBase {

    @Autowired private ObjectMapper objectMapper;
    @Autowired private JdbcTemplate jdbc;
    @Autowired private ImportService importService;

    private Tenant a;
    private Tenant b;
    /** In the same organisation as a, with no deal of their own. */
    private User other;

    @BeforeEach
    void seed() {
        a = tenant("NameA");
        b = tenant("NameB");
        other = user(a.org, UserRole.AGENT, "NameA-other", "agent-password");
    }

    @AfterEach
    void cleanUp() {
        Purge.organisation(jdbc, a.orgId());
        Purge.organisation(jdbc, b.orgId());
    }

    private JsonNode send(HttpMethod method, String path, User as, Object body, int expected) throws Exception {
        MockHttpServletRequestBuilder req = request(method, "/api/v1/companies/" + a.companyId + path)
                .header("Authorization", bearer(as));
        if (body != null) {
            req.contentType(MediaType.APPLICATION_JSON).content(objectMapper.writeValueAsString(body));
        }
        String json = mockMvc.perform(req).andExpect(status().is(expected)).andReturn().getResponse()
                .getContentAsString();
        return objectMapper.readTree(json).get("data");
    }

    private static List<String> strings(JsonNode array) {
        List<String> out = new ArrayList<>();
        array.forEach(n -> out.add(n.asText()));
        return out;
    }

    private static List<String> names(JsonNode prospects) {
        List<String> out = new ArrayList<>();
        prospects.forEach(n -> out.add(n.get("name").asText()));
        return out;
    }

    private List<String> rename(User as, String name) throws Exception {
        return strings(send(HttpMethod.PUT, "", as, Map.of("name", name, "entityType", "PRIVATE_LIMITED_COMPANY"), 200)
                .get("formerNames"));
    }

    private JsonNode setFormer(User as, List<String> names, int expected) throws Exception {
        return send(HttpMethod.PUT, "/former-names", as, Map.of("names", names), expected);
    }

    private static Map<String, String> prospect(String name, String kind, String note) {
        Map<String, String> m = new HashMap<>();
        m.put("name", name);
        m.put("kind", kind);
        m.put("note", note);
        return m;
    }

    @Test
    void renamingKeepsTheOldNameAndRenamingBackDropsIt() throws Exception {
        assertThat(rename(a.agent, "Second Name")).containsExactly("NameA Textiles");
        assertThat(rename(a.agent, " second  NAME ")).containsExactly("NameA Textiles");
        assertThat(rename(a.agent, "Third Name")).containsExactly("NameA Textiles", "second  NAME");
        assertThat(rename(a.agent, "nameA textiles")).containsExactly("second  NAME", "Third Name");

        JsonNode seen = send(HttpMethod.GET, "", a.admin, null, 200);
        assertThat(seen.get("name").asText()).isEqualTo("nameA textiles");
        assertThat(strings(seen.get("formerNames"))).containsExactly("second  NAME", "Third Name");
    }

    @Test
    void renamingAtTheSameTimeLosesNoName() throws Exception {
        List<Callable<Object>> jobs = new ArrayList<>();
        for (int i = 0; i < 6; i++) {
            CompanyRequest r = new CompanyRequest("Name " + i, EntityType.PRIVATE_LIMITED_COMPANY, null, null);
            jobs.add(() -> companyService.updateCompany(a.companyId, r, a.orgId(), a.admin.getId(), true));
        }
        ExecutorService pool = Executors.newFixedThreadPool(6);
        try {
            for (Future<Object> f : pool.invokeAll(jobs)) {
                f.get();
            }
        } finally {
            pool.shutdownNow();
        }
        assertThat(strings(send(HttpMethod.GET, "", a.admin, null, 200).get("formerNames"))).hasSize(6);
    }

    @Test
    void formerNamesAreReplacedTrimmedAndChecked() throws Exception {
        assertThat(strings(setFormer(a.agent, List.of(" Old Co ", "old  co", "Older Co"), 200).get("formerNames")))
                .containsExactly("Old Co", "Older Co");
        setFormer(a.agent, List.of("namea TEXTILES"), 400);
        setFormer(a.agent, List.of(" "), 400);
        setFormer(a.agent, List.of("\u2003"), 400);
        setFormer(a.agent, List.of("x".repeat(256)), 400);
        send(HttpMethod.PUT, "/former-names", a.agent, Map.of(), 400);
        assertThat(strings(setFormer(a.agent, List.of(), 200).get("formerNames"))).isEmpty();
    }

    @Test
    void prospectsAreAddedChangedAndRemoved() throws Exception {
        send(HttpMethod.POST, "/prospects", a.agent, prospect(" Jungle   Capital ", null, " "), 201);
        JsonNode list = send(HttpMethod.POST, "/prospects", a.admin, prospect("Agri Fund", "investor", "via CA"), 201);
        assertThat(names(list)).containsExactly("Jungle Capital", "Agri Fund");
        assertThat(list.get(0).get("kind").isNull()).isTrue();
        assertThat(list.get(0).get("note").isNull()).isTrue();

        String id = list.get(0).get("id").asText();
        list = send(HttpMethod.PUT, "/prospects/" + id, a.agent, prospect("Jungle Capital", "lender", "call"), 200);
        assertThat(list.get(0).get("kind").asText()).isEqualTo("lender");
        assertThat(list.get(0).get("note").asText()).isEqualTo("call");

        assertThat(names(send(HttpMethod.DELETE, "/prospects/" + id, a.agent, null, 200)))
                .containsExactly("Agri Fund");
        send(HttpMethod.DELETE, "/prospects/" + id, a.agent, null, 404);
        // A removed name can come back.
        send(HttpMethod.POST, "/prospects", a.agent, prospect("jungle capital", null, null), 201);
    }

    @Test
    void aNameIsListedOnceAndNotWhenItHasAFile() throws Exception {
        String id = send(HttpMethod.POST, "/prospects", a.agent, prospect("Jungle", null, null), 201)
                .get(0).get("id").asText();
        send(HttpMethod.POST, "/prospects", a.agent, prospect("JUNGLE", null, null), 409);
        send(HttpMethod.POST, "/prospects", a.agent, prospect("namea  bank", null, null), 409);
        send(HttpMethod.PUT, "/prospects/" + id, a.agent, prospect("NameA Bank", null, null), 409);

        // A file opened after the name was noted must not block changing its note.
        jdbc.update("UPDATE company_prospects SET name = 'NameA Bank' WHERE id = ?", UUID.fromString(id));
        send(HttpMethod.PUT, "/prospects/" + id, a.agent, prospect("NameA Bank", "lender", "later"), 200);
    }

    @Test
    void prospectInputIsChecked() throws Exception {
        send(HttpMethod.POST, "/prospects", a.agent, prospect("  ", null, null), 400);
        send(HttpMethod.POST, "/prospects", a.agent, prospect("\u2003", null, null), 400);
        send(HttpMethod.POST, "/prospects", a.agent, prospect("x".repeat(81), null, null), 400);
        send(HttpMethod.POST, "/prospects", a.agent, prospect("Ok", "friend", null), 400);
        send(HttpMethod.POST, "/prospects", a.agent, prospect("Ok", null, "x".repeat(201)), 400);
    }

    @Test
    void anUnassignedDealLetsAgentsReadButNotChange() throws Exception {
        String id = send(HttpMethod.POST, "/prospects", a.agent, prospect("Jungle", null, null), 201)
                .get(0).get("id").asText();
        jdbc.update("UPDATE deals SET assigned_to = NULL WHERE id = ?", a.dealId);

        assertThat(names(send(HttpMethod.GET, "/prospects", other, null, 200))).containsExactly("Jungle");
        send(HttpMethod.POST, "/prospects", other, prospect("No", null, null), 403);
        send(HttpMethod.PUT, "/prospects/" + id, other, prospect("No", null, null), 403);
        send(HttpMethod.DELETE, "/prospects/" + id, other, null, 403);
        setFormer(other, List.of("No"), 403);
    }

    @Test
    void customersYouCannotSeeAreOutOfReach() throws Exception {
        String id = send(HttpMethod.POST, "/prospects", a.admin, prospect("Private", null, null), 201)
                .get(0).get("id").asText();
        for (User outsider : List.of(other, b.admin, b.agent)) {
            send(HttpMethod.GET, "/prospects", outsider, null, 404);
            send(HttpMethod.POST, "/prospects", outsider, prospect("No", null, null), 404);
            send(HttpMethod.PUT, "/prospects/" + id, outsider, prospect("No", null, null), 404);
            send(HttpMethod.DELETE, "/prospects/" + id, outsider, null, 404);
        }
        setFormer(b.admin, List.of("No"), 404);
        mockMvc.perform(request(HttpMethod.DELETE, "/api/v1/companies/" + b.companyId + "/prospects/" + id)
                .header("Authorization", bearer(b.admin))).andExpect(status().isNotFound());
        assertThat(names(send(HttpMethod.GET, "/prospects", a.admin, null, 200))).containsExactly("Private");
    }

    private static byte[] sheet(String... customers) throws Exception {
        try (XSSFWorkbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("Sheet1");
            String[] headers = { "Name", "AMT", "FI", "Product", "Lender", "Status", "Assigned", "Referred By" };
            Row header = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                header.createCell(i).setCellValue(headers[i]);
            }
            for (int r = 0; r < customers.length; r++) {
                Row row = sheet.createRow(r + 1);
                row.createCell(0).setCellValue(customers[r]);
                row.createCell(1).setCellValue(3);
                row.createCell(3).setCellValue("Term Loan");
                row.createCell(4).setCellValue("NameA Bank");
                row.createCell(5).setCellValue("Meeting Pending");
            }
            wb.write(out);
            return out.toByteArray();
        }
    }

    private ImportBatchResponse preview(String... customers) throws Exception {
        return importService.preview(a.orgId(), a.admin.getId(), "book.xlsx",
                new ByteArrayInputStream(sheet(customers)));
    }

    private UUID addCompany(String name) {
        return companyService.createCompany(new CompanyRequest(name, EntityType.PRIVATE_LIMITED_COMPANY, null, null),
                a.orgId(), a.admin.getId()).id();
    }

    @Test
    void importFindsARenamedCustomerByItsOldName() throws Exception {
        rename(a.admin, "New Name");
        ImportBatchResponse batch = preview("namea textiles");
        assertThat(importService.listRows(batch.id(), a.orgId(), null)).singleElement()
                .extracting(ImportRowResponse::matchedCompanyId).isEqualTo(a.companyId);
        assertThat(importService.commit(batch.id(), a.orgId(), a.admin.getId()).companiesCreated()).isZero();
    }

    @Test
    void importFindsACustomerRenamedBetweenPreviewAndCommit() throws Exception {
        ImportBatchResponse batch = preview("Sheet Name");
        setFormer(a.admin, List.of("Sheet Name"), 200);
        assertThat(importService.commit(batch.id(), a.orgId(), a.admin.getId()).companiesCreated()).isZero();
    }

    @Test
    void importPrefersACurrentNameOverAFormerOne() throws Exception {
        rename(a.admin, "New Name");
        UUID current = addCompany("NameA Textiles");
        ImportBatchResponse batch = preview("NameA Textiles");
        assertThat(importService.listRows(batch.id(), a.orgId(), null)).singleElement()
                .extracting(ImportRowResponse::matchedCompanyId).isEqualTo(current);
    }

    @Test
    void importAsksWhenTwoCustomersShareAFormerName() throws Exception {
        setFormer(a.admin, List.of("Shared Name"), 200);
        UUID second = addCompany("Second Co");
        companyService.setFormerNames(second, List.of("shared name"), a.orgId(), a.admin.getId(), true);

        ImportBatchResponse batch = preview("Shared Name");
        List<ImportRowResponse> review = importService.listRows(batch.id(), a.orgId(), ImportRowStatus.NEEDS_REVIEW);
        assertThat(review).hasSize(1);
        assertThat(review.get(0).matchedCompanyId()).isNull();
        assertThat(review.get(0).issues()).anyMatch(i -> i.code().equals("AMBIGUOUS_COMPANY"));
        assertThat(importService.commit(batch.id(), a.orgId(), a.admin.getId()).companiesCreated()).isEqualTo(1);
    }
}
