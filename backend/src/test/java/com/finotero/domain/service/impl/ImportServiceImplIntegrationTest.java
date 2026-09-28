package com.finotero.domain.service.impl;

import com.finotero.domain.dto.importing.ImportBatchResponse;
import com.finotero.domain.dto.importing.ImportCommitResponse;
import com.finotero.domain.dto.importing.ImportRowResponse;
import com.finotero.domain.entity.Application;
import com.finotero.domain.entity.Organization;
import com.finotero.domain.entity.User;
import com.finotero.domain.enums.ApplicationStatus;
import com.finotero.domain.enums.ImportRowStatus;
import com.finotero.domain.enums.UserRole;
import com.finotero.domain.repository.*;
import com.finotero.domain.service.ImportService;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.data.domain.Pageable;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.util.List;
import java.util.UUID;

import static org.assertj.core.api.Assertions.assertThat;

// Exercises the whole preview -> commit pipeline against a real Postgres
// instance with a synthetic workbook, since the actual Tech dump/Aug26
// file isn't available yet. @Transactional rolls everything back, so this
// never leaves data behind in the dev DB.
@SpringBootTest
@Transactional
class ImportServiceImplIntegrationTest {

    @Autowired
    private ImportService importService;
    @Autowired
    private OrganizationRepository organizationRepository;
    @Autowired
    private UserRepository userRepository;
    @Autowired
    private CompanyRepository companyRepository;
    @Autowired
    private DealRepository dealRepository;
    @Autowired
    private ApplicationRepository applicationRepository;
    @Autowired
    private LenderAliasRepository lenderAliasRepository;

    @Test
    void previewThenCommit_createsCompaniesDealsApplications() throws Exception {
        Organization org = new Organization();
        org.setName("Import Test Org " + UUID.randomUUID());
        org = organizationRepository.save(org);

        User admin = new User();
        admin.setOrganization(org);
        admin.setName("Import Tester");
        admin.setEmail("import-tester-" + UUID.randomUUID() + "@finotero.com");
        admin.setPasswordHash("x");
        admin.setRole(UserRole.ADMIN);
        admin.setMustChangePassword(false);
        admin = userRepository.save(admin);

        byte[] workbook = buildWorkbook();

        ImportBatchResponse batch = importService.preview(org.getId(), admin.getId(), "test.xlsx",
                new ByteArrayInputStream(workbook));

        assertThat(batch.totalRows()).isEqualTo(3);
        assertThat(batch.readyRows()).isEqualTo(2); // rows 1 and 3
        assertThat(batch.reviewRows()).isEqualTo(1); // row 2: "Yet to send" is an approximate status match

        List<ImportRowResponse> reviewRows = importService.listRows(batch.id(), org.getId(),
                ImportRowStatus.NEEDS_REVIEW);
        assertThat(reviewRows).hasSize(1);
        assertThat(reviewRows.get(0).statusRaw()).isEqualTo("Yet to send");

        ImportCommitResponse result = importService.commit(batch.id(), org.getId(), admin.getId());

        assertThat(result.companiesCreated()).isEqualTo(2);
        assertThat(result.dealsCreated()).isEqualTo(2); // Zenith's two rows share one deal
        assertThat(result.applicationsCreated()).isEqualTo(3);
        assertThat(result.lendersCreated()).isEqualTo(1); // "Tap Fintech" reused across rows 1 and 2
        assertThat(result.rowsSkipped()).isZero();

        assertThat(companyRepository.findAllByOrganizationId(org.getId())).hasSize(2);
        assertThat(dealRepository.findAllByOrganizationId(org.getId())).hasSize(2);
        assertThat(lenderAliasRepository.findAllByOrganizationId(org.getId())).hasSize(1);

        var zenithDeal = dealRepository.findAllByOrganizationId(org.getId()).stream()
                .filter(d -> d.getCompany().getName().equals("Zenith Foods Pvt Ltd"))
                .findFirst().orElseThrow();
        List<Application> zenithApps = applicationRepository.findAllByOrganizationIdAndDeletedAtIsNull(org.getId(),
                        Pageable.unpaged())
                .stream().filter(a -> a.getDeal().getId().equals(zenithDeal.getId())).toList();
        assertThat(zenithApps).hasSize(2);
        assertThat(zenithApps).extracting(Application::getStatus)
                .containsExactlyInAnyOrder(ApplicationStatus.MEETING, ApplicationStatus.MEETING);

        var brightDeal = dealRepository.findAllByOrganizationId(org.getId()).stream()
                .filter(d -> d.getCompany().getName().equals("Bright Agro LLP"))
                .findFirst().orElseThrow();
        Application brightApp = applicationRepository.findAllByOrganizationIdAndDeletedAtIsNull(org.getId(),
                        Pageable.unpaged())
                .stream().filter(a -> a.getDeal().getId().equals(brightDeal.getId())).findFirst().orElseThrow();
        assertThat(brightApp.getLender()).isNull(); // "-" means legitimately unassigned
        assertThat(brightApp.getStatus()).isEqualTo(ApplicationStatus.DOCS);
    }

    // A workbook without the original book's tab names ("Tech dump", "Aug26")
    // used to preview as 0 rows; every sheet with a usable header is read.
    @Test
    void preview_readsAnySheetWithAHeader_whenTheUsualTabsAreMissing() throws Exception {
        Organization org = new Organization();
        org.setName("Import Test Org " + UUID.randomUUID());
        org = organizationRepository.save(org);
        User admin = new User();
        admin.setOrganization(org);
        admin.setName("Import Tester");
        admin.setEmail("import-tester-" + UUID.randomUUID() + "@finotero.com");
        admin.setPasswordHash("x");
        admin.setRole(UserRole.ADMIN);
        admin.setMustChangePassword(false);
        admin = userRepository.save(admin);

        byte[] workbook;
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet notes = wb.createSheet("Notes"); // no header: ignored
            notes.createRow(0).createCell(0).setCellValue("Pipeline as of September");
            Sheet sheet = wb.createSheet("Sheet1");
            Row header = sheet.createRow(0);
            String[] headers = { "Name", "AMT", "FI", "Product", "Lender", "Status", "Assigned", "Referred By" };
            for (int i = 0; i < headers.length; i++) {
                header.createCell(i).setCellValue(headers[i]);
            }
            writeRow(sheet, 1, "Zenith Foods Pvt Ltd", 3, "Direct", "TL", "Tap Fintech", "Meeting Pending", "", "");
            ByteArrayOutputStream out = new ByteArrayOutputStream();
            wb.write(out);
            workbook = out.toByteArray();
        }

        ImportBatchResponse batch = importService.preview(org.getId(), admin.getId(), "book.xlsx",
                new ByteArrayInputStream(workbook));
        assertThat(batch.totalRows()).isEqualTo(1);
    }

    private byte[] buildWorkbook() throws Exception {
        try (XSSFWorkbook wb = new XSSFWorkbook()) {
            Sheet sheet = wb.createSheet("Tech dump");
            String[] headers = { "Name", "AMT", "FI", "Product", "Lender", "Status", "Assigned", "Referred By" };
            Row header = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                header.createCell(i).setCellValue(headers[i]);
            }

            writeRow(sheet, 1, "Zenith Foods Pvt Ltd", 3, "Direct", "TL", "Tap Fintech", "Meeting Pending", "",
                    "Ankit-air8");
            writeRow(sheet, 2, "Zenith Foods Pvt Ltd", 3, "Direct", "WCDL", "Tap Fintech", "Yet to send", "", "");
            writeRow(sheet, 3, "Bright Agro LLP", 2, "Leasing", "Leasing", "-", "Docs Pending", "", "");

            ByteArrayOutputStream out = new ByteArrayOutputStream();
            wb.write(out);
            return out.toByteArray();
        }
    }

    private void writeRow(Sheet sheet, int rowNum, String name, double amt, String fi, String product,
            String lender, String status, String assigned, String referredBy) {
        Row row = sheet.createRow(rowNum);
        row.createCell(0).setCellValue(name);
        row.createCell(1).setCellValue(amt);
        row.createCell(2).setCellValue(fi);
        row.createCell(3).setCellValue(product);
        row.createCell(4).setCellValue(lender);
        row.createCell(5).setCellValue(status);
        row.createCell(6).setCellValue(assigned);
        row.createCell(7).setCellValue(referredBy);
    }
}
