package com.finotero.domain.service.importing;

import java.time.LocalDate;
import java.time.format.DateTimeFormatter;
import java.time.format.DateTimeParseException;
import java.util.List;

// Best-effort parse for date cells that came through as text rather than an
// Excel date-formatted number. Tries the formats the source notes suggest
// ("d/m:" prefixes in Remarks imply d/M dates) plus common spreadsheet
// conventions; returns null rather than throwing when nothing matches, so
// an unparseable date degrades to "missing" instead of failing the row.
final class DateTextParser {

    private DateTextParser() {
    }

    private static final List<DateTimeFormatter> FORMATS = List.of(
            DateTimeFormatter.ofPattern("d/M/yyyy"),
            DateTimeFormatter.ofPattern("dd-MM-yyyy"),
            DateTimeFormatter.ofPattern("dd/MM/yyyy"),
            DateTimeFormatter.ofPattern("yyyy-MM-dd"),
            DateTimeFormatter.ofPattern("d-MMM-yyyy"),
            DateTimeFormatter.ofPattern("d MMM yyyy"),
            DateTimeFormatter.ofPattern("MMM d, yyyy"));

    static LocalDate tryParse(String raw) {
        String trimmed = raw.trim();
        for (DateTimeFormatter fmt : FORMATS) {
            try {
                return LocalDate.parse(trimmed, fmt);
            } catch (DateTimeParseException ignored) {
                // try the next format
            }
        }
        return null;
    }
}
