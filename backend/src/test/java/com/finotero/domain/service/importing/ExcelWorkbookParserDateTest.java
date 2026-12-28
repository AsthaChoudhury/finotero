package com.finotero.domain.service.importing;

import org.apache.poi.ss.usermodel.CellStyle;
import org.apache.poi.ss.usermodel.DateUtil;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.junit.jupiter.api.Test;

import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.LocalDate;
import java.util.List;

import static org.assertj.core.api.Assertions.assertThat;

class ExcelWorkbookParserDateTest {

    @Test
    void aPlainNumberInADateColumnIsNotADate() throws IOException {
        assertThat(renewalDateFrom(365)).isNull();
    }

    @Test
    void aRealDateIsKept() throws IOException {
        LocalDate date = LocalDate.of(2027, 2, 17);
        assertThat(renewalDateFrom(DateUtil.getExcelDate(date))).isEqualTo(date);
    }

    private static LocalDate renewalDateFrom(double value) throws IOException {
        try (XSSFWorkbook workbook = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            var sheet = workbook.createSheet("Book");
            Row header = sheet.createRow(0);
            String[] names = {"Customer", "Product", "Amount", "Lender", "Lender status", "Renewal Date"};
            for (int i = 0; i < names.length; i++) {
                header.createCell(i).setCellValue(names[i]);
            }
            CellStyle dates = workbook.createCellStyle();
            dates.setDataFormat(workbook.createDataFormat().getFormat("dd/mm/yyyy"));
            Row row = sheet.createRow(1);
            row.createCell(0).setCellValue("Acme Foods");
            row.createCell(3).setCellValue("Jio");
            row.createCell(4).setCellValue("Rejected");
            row.createCell(5).setCellValue(value);
            row.getCell(5).setCellStyle(dates);
            workbook.write(out);
            var sheets = new ExcelWorkbookParser().parse(new ByteArrayInputStream(out.toByteArray()), List.of("Book"));
            assertThat(sheets.get(0).rows()).hasSize(1);
            return sheets.get(0).rows().get(0).renewalDate;
        }
    }
}
